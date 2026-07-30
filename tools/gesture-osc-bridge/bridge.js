#!/usr/bin/env node
/**
 * Gesture -> OSC bridge for the Spectacles lens.
 *
 * A Spectacles Lens can only speak WebSocket / HTTP, not raw UDP. This bridge
 * accepts the lens's gesture stream over a WebSocket and re-emits each message
 * as a real OSC-over-UDP packet, so Open Stage Control / TouchDesigner /
 * Max / Chataigne / etc. can consume the gestures.
 *
 *   Lens  --(JSON over ws)-->  this bridge  --(OSC over UDP)-->  OSC app
 *
 * Wire protocol from the lens (one JSON object per WebSocket text frame):
 *   { "addr": "/gesture/right/pinch", "args": [1] }
 *   { "addr": "/gesture/right/pinchStrength", "args": [0.82] }
 * Numeric args are sent as OSC float32 ('f'); string args as OSC string ('s').
 *
 * Zero npm dependencies - uses only Node built-ins (http, crypto, dgram).
 *
 * Config via environment variables:
 *   WS_PORT    WebSocket port the lens connects to   (default 8001)
 *   OSC_HOST   UDP host to send OSC to                (default 127.0.0.1)
 *   OSC_PORT   UDP port to send OSC to                (default 9000)
 *
 * Run:  node bridge.js
 */

const http = require("http")
const crypto = require("crypto")
const dgram = require("dgram")

const WS_PORT = Number(process.env.WS_PORT || 8001)
const OSC_HOST = process.env.OSC_HOST || "127.0.0.1"
const OSC_PORT = Number(process.env.OSC_PORT || 9000)

const WS_GUID = "258EAFA5-E914-47DA-95CA-C5AB0DC85B11"

const udp = dgram.createSocket("udp4")

function log(...args) {
  console.log(new Date().toISOString(), ...args)
}

// ---- OSC encoding ----------------------------------------------------------

function oscString(str) {
  const raw = Buffer.from(str, "ascii")
  const padded = Buffer.alloc((Math.floor(raw.length / 4) + 1) * 4) // +1 guarantees >=1 null
  raw.copy(padded)
  return padded
}

function oscMessage(addr, args) {
  const parts = [oscString(addr)]
  let typeTag = ","
  const argBuffers = []
  for (const arg of args) {
    if (typeof arg === "string") {
      typeTag += "s"
      argBuffers.push(oscString(arg))
    } else {
      // numbers (and booleans coerced below) -> float32
      typeTag += "f"
      const b = Buffer.alloc(4)
      b.writeFloatBE(typeof arg === "boolean" ? (arg ? 1 : 0) : Number(arg), 0)
      argBuffers.push(b)
    }
  }
  parts.push(oscString(typeTag))
  return Buffer.concat(parts.concat(argBuffers))
}

function sendOsc(addr, args) {
  const packet = oscMessage(addr, args)
  udp.send(packet, OSC_PORT, OSC_HOST, (err) => {
    if (err) log("UDP send error:", err.message)
  })
}

// ---- Minimal WebSocket server (receive text frames from the lens) ----------

const server = http.createServer((req, res) => {
  res.writeHead(426, {"content-type": "text/plain"})
  res.end("Upgrade Required: this endpoint speaks WebSocket only.")
})

server.on("upgrade", (req, socket) => {
  const key = req.headers["sec-websocket-key"]
  if (!key) {
    socket.destroy()
    return
  }
  const accept = crypto
    .createHash("sha1")
    .update(key + WS_GUID)
    .digest("base64")
  socket.write(
    "HTTP/1.1 101 Switching Protocols\r\n" +
      "Upgrade: websocket\r\n" +
      "Connection: Upgrade\r\n" +
      "Sec-WebSocket-Accept: " +
      accept +
      "\r\n\r\n"
  )
  log("Lens connected from " + socket.remoteAddress)

  let buffer = Buffer.alloc(0)

  socket.on("data", (chunk) => {
    buffer = Buffer.concat([buffer, chunk])
    buffer = drainFrames(socket, buffer)
  })
  socket.on("close", () => log("Lens disconnected"))
  socket.on("error", (e) => log("Socket error:", e.message))
})

// Server -> client frame (unmasked). Used for pong / close only.
function sendControlFrame(socket, opcode, payload) {
  const body = payload || Buffer.alloc(0)
  const header = Buffer.from([0x80 | opcode, body.length]) // assumes <126 bytes
  socket.write(Buffer.concat([header, body]))
}

// Parse as many complete frames as are buffered; return the unconsumed tail.
function drainFrames(socket, buf) {
  while (buf.length >= 2) {
    const fin = (buf[0] & 0x80) !== 0
    const opcode = buf[0] & 0x0f
    const masked = (buf[1] & 0x80) !== 0
    let len = buf[1] & 0x7f
    let offset = 2

    if (len === 126) {
      if (buf.length < offset + 2) break
      len = buf.readUInt16BE(offset)
      offset += 2
    } else if (len === 127) {
      if (buf.length < offset + 8) break
      // Low 32 bits are plenty for our tiny messages.
      len = buf.readUInt32BE(offset + 4)
      offset += 8
    }

    let maskKey = null
    if (masked) {
      if (buf.length < offset + 4) break
      maskKey = buf.slice(offset, offset + 4)
      offset += 4
    }

    if (buf.length < offset + len) break // wait for full payload

    let payload = buf.slice(offset, offset + len)
    if (masked && maskKey) {
      const unmasked = Buffer.alloc(len)
      for (let i = 0; i < len; i++) unmasked[i] = payload[i] ^ maskKey[i & 3]
      payload = unmasked
    }
    buf = buf.slice(offset + len)

    if (opcode === 0x8) {
      // close
      sendControlFrame(socket, 0x8, Buffer.alloc(0))
      socket.end()
      break
    } else if (opcode === 0x9) {
      // ping -> pong
      sendControlFrame(socket, 0xa, payload)
    } else if (opcode === 0x1) {
      // text frame (we don't handle fragmentation; lens sends whole messages)
      if (fin) handleMessage(payload.toString("utf8"))
    }
    // opcode 0x0 (continuation), 0x2 (binary), 0xA (pong) ignored
  }
  return buf
}

function handleMessage(text) {
  let msg
  try {
    msg = JSON.parse(text)
  } catch {
    log("Ignoring non-JSON message:", text.slice(0, 80))
    return
  }
  if (!msg || typeof msg.addr !== "string") {
    log("Ignoring message without addr:", text.slice(0, 80))
    return
  }
  const args = Array.isArray(msg.args) ? msg.args : []
  sendOsc(msg.addr, args)
  log("OSC ->", msg.addr, JSON.stringify(args))
}

server.listen(WS_PORT, () => {
  log(
    "Gesture->OSC bridge ready. WebSocket ws://0.0.0.0:" +
      WS_PORT +
      "  forwarding OSC to udp://" +
      OSC_HOST +
      ":" +
      OSC_PORT
  )
  log("Point your lens GestureOscSender.bridgeUrl at ws://<this-pc-ip>:" + WS_PORT)
})
