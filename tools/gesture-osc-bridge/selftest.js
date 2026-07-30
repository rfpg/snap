// Self-test: start the bridge, send gesture JSON over WebSocket, verify OSC/UDP out.
const {spawn} = require("child_process")
const dgram = require("dgram")
const path = require("path")

const WS_PORT = 8099
const OSC_PORT = 9099

function readOscString(buf, offset) {
  let end = offset
  while (end < buf.length && buf[end] !== 0) end++
  const str = buf.toString("ascii", offset, end)
  const next = (Math.floor((end - offset) / 4) + 1) * 4 + offset
  return [str, next]
}

const received = []
const udp = dgram.createSocket("udp4")
udp.on("message", (msg) => {
  const [addr, o1] = readOscString(msg, 0)
  const [types] = readOscString(msg, o1)
  received.push({addr, types})
  console.log("UDP got OSC:", addr, types)
})
udp.bind(OSC_PORT)

const bridge = spawn(process.execPath, [path.join(__dirname, "bridge.js")], {
  env: {...process.env, WS_PORT: String(WS_PORT), OSC_PORT: String(OSC_PORT), OSC_HOST: "127.0.0.1"},
  stdio: ["ignore", "inherit", "inherit"],
})

function finish(code) {
  bridge.kill()
  udp.close()
  process.exit(code)
}

setTimeout(() => {
  const ws = new WebSocket("ws://127.0.0.1:" + WS_PORT)
  ws.onopen = () => {
    ws.send(JSON.stringify({addr: "/gesture/right/pinch", args: [1]}))
    ws.send(JSON.stringify({addr: "/gesture/right/pinchStrength", args: [0.82]}))
    ws.send(JSON.stringify({addr: "/gesture/left/grab", args: [1]}))
    setTimeout(() => {
      ws.close()
      const ok =
        received.length === 3 &&
        received[0].addr === "/gesture/right/pinch" &&
        received[1].types === ",f" &&
        received[2].addr === "/gesture/left/grab"
      console.log(ok ? "SELFTEST PASS" : "SELFTEST FAIL: " + JSON.stringify(received))
      finish(ok ? 0 : 1)
    }, 400)
  }
  ws.onerror = (e) => {
    console.log("WS error", e.message || e)
    finish(1)
  }
}, 600)
