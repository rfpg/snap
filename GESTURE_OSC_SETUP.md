# Spectacles Hand Gestures → OSC

Stream basic hand gestures from the Spectacles lens to **Open Stage Control**
(or any OSC app: TouchDesigner, Max/MSP, Chataigne, Ableton via OSC, …).

```
Spectacles Lens ──(gesture JSON over WebSocket)──► Node bridge (your PC) ──(OSC over UDP)──► OSC app
```

**Why a bridge?** A Spectacles lens can only open WebSocket/HTTP connections —
it cannot send raw UDP. The bridge does the UDP/OSC half on your computer. This
covers both "UDP" and "Open Stage Control" with one path.

---

## What's included

| File | Role |
|---|---|
| `Assets/GestureOSC/GestureOscSender.ts` | Lens component: detects gestures via the Spectacles Interaction Kit and sends them over a WebSocket. |
| `tools/gesture-osc-bridge/bridge.js` | Node bridge: WebSocket in → OSC-over-UDP out. Zero npm dependencies. |
| `tools/gesture-osc-bridge/selftest.js` | Verifies the bridge without the headset (`node selftest.js`). |

### Gestures detected (both hands)
| OSC address | Args | Meaning |
|---|---|---|
| `/gesture/<hand>/pinch` | `1`/`0` | Pinch down / up (event) |
| `/gesture/<hand>/pinchStrength` | `0.0–1.0` | Continuous pinch closeness (throttled) |
| `/gesture/<hand>/grab` | `1`/`0` | Closed fist begin / end |
| `/gesture/<hand>/open` | `1`/`0` | Flat open palm begin / end |
| `/gesture/<hand>/palmtap` | `1`/`0` | Palm tap (right hand only on current SIK) |
| `/gesture/<hand>/palm` | `x y z` | Palm-center world position (off by default) |

`<hand>` is `left` or `right`. All numeric args are sent as OSC `float32`.
The prefix `/gesture` and every gesture toggle are configurable on the component.

---

## 1. Run the bridge (your PC)

```sh
node tools/gesture-osc-bridge/bridge.js
```

Config via environment variables (all optional):

| Var | Default | Meaning |
|---|---|---|
| `WS_PORT` | `8001` | WebSocket port the lens connects to |
| `OSC_HOST` | `127.0.0.1` | Where to send OSC |
| `OSC_PORT` | `9000` | OSC/UDP port to send to |

Example, sending OSC to Open Stage Control on port 9000:

```sh
# PowerShell
$env:OSC_PORT="9000"; node tools/gesture-osc-bridge/bridge.js
```

Verify it works end-to-end (no headset needed):

```sh
node tools/gesture-osc-bridge/selftest.js   # prints SELFTEST PASS
```

## 2. Point Open Stage Control at it

Launch Open Stage Control so it **listens for OSC on the bridge's `OSC_PORT`**
(e.g. `9000`). In O-S-C that's the `--osc-port` / "OSC port" server option.
Each widget's address should match an address above, e.g. set a fader's address
to `/gesture/right/pinchStrength`. (Open Stage Control's own web UI runs on its
separate `--port`, usually 8080 — that's unrelated to the OSC port.)

## 3. Add hand models to the scene (Lens Studio, one-time)

The Spectacles Interaction Kit is already in the project; its hand-tracking +
visible hand mesh live in a prefab that must be dragged in once:

1. In the **Asset Browser**, open `SpectaclesInteractionKit.lspkg/Prefabs/`.
2. Drag **`SpectaclesInteractionKit.prefab`** into the **Scene Hierarchy**.
   This adds hand tracking, the **hand visual meshes**, the InteractionManager,
   and interactors. (It finds your existing Camera automatically.)

> The gesture detection needs SIK present in the scene; the hand *meshes* come
> from this prefab too, so this single step satisfies "hand models for Specs".

## 4. Add the gesture sender (Lens Studio, one-time)

1. Bring Lens Studio to the foreground so it imports the new
   `Assets/GestureOSC/GestureOscSender.ts` (it auto-imports on focus).
2. Create an empty Scene Object (e.g. `GestureOSC`) and add the
   **GestureOscSender** script component to it.
3. Add an **Internet Module** asset (Asset Browser → **+** → Internet Module)
   and assign it to the component's **Internet Module** field.
4. Set **Bridge Url**:
   - Lens Studio **Preview** on this PC: `ws://127.0.0.1:8001`
   - On **device** (Spectacles): `ws://<your-PC-LAN-IP>:8001`
     (find it with `ipconfig`; PC and Spectacles must share a network).
5. Toggle which gestures to send / set the OSC prefix as desired.

## 5. Enable internet permission

Project Settings → **Extended Permissions** → enable **Internet Access**
(required for the lens to open the WebSocket).

---

## Notes & troubleshooting

- **On-device `ws://` to a LAN IP:** works on the same network. If your OSC app
  is on a *different* machine than the bridge, set `OSC_HOST` to that machine.
- **Nothing arrives in the OSC app:** confirm `node selftest.js` passes, then
  confirm the OSC app's listen port equals the bridge's `OSC_PORT`.
- **Lens can't connect:** check the bridge is running, the `bridgeUrl`
  host/port match, and Internet Access permission is enabled.
- **Repurposing:** the bridge is a generic WS-JSON→OSC relay. Send any
  `{ "addr": "/your/address", "args": [ ... ] }` and it forwards as OSC.
- The bridge is dependency-free (Node built-ins only) — no `npm install`.
```
