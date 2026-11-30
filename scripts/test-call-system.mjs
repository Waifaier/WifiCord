// Executar na raiz do projeto. Ferramentas locais: npm install --prefix .codex/call-test-tools --no-save --ignore-scripts playwright-core werift@0.24.4
// Câmera/microfone sintéticos; transporte WebRTC real. Nenhum acesso a produção ou aos cookies do YouTube.
import { createRequire } from "node:module";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import assert from "node:assert/strict";
import vm from "node:vm";
import { spawn } from "node:child_process";
const require = createRequire(import.meta.url);
const { chromium } = require(
  path.resolve(".codex/call-test-tools/node_modules/playwright-core"),
);
const root = process.cwd();
const out = path.join(root, "tmp-platform-tests/call-system");
fs.mkdirSync(out, { recursive: true });
const html = fs.readFileSync("client/index.html", "utf8");
const markup = html.slice(
  html.indexOf('    <div id="call-bar"'),
  html.indexOf('    <div id="call-context-menu"'),
);
const fixture = `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/css/style.css"><link rel="stylesheet" href="/css/premium-theme.css"><link rel="stylesheet" href="/css/pingo.css"><link rel="stylesheet" href="/css/call-system.css"><style>body{margin:0;padding:0;display:block!important;min-width:0!important;background:#0c0f13}.test-shell{width:min(100%,950px);margin:auto}#mini-call-dock:not(.hidden){position:fixed;bottom:20px;left:20px;display:block!important;background:#222;padding:20px;z-index:6000}</style></head><body><div class="test-shell">${markup}</div><div id="mini-call-dock" class="mini-call-dock hidden"><button id="mini-call-mic">Mic</button><button id="mini-call-cam">Cam</button><button id="mini-call-hangup">Sair</button><span>Voltar à chamada</span></div><div class="pingo-root">Pingo global</div><script>
const id=Number(new URLSearchParams(location.search).get('id'))||1;
const app={currentUser:{id,displayName:'Pessoa '+id,settings:{outputVolume:100}},activeServerId:1,activeChannelId:1,channels:[{id:1,name:'Sala de música e conversa com um nome muito longo'}],serverMembers:[{id:1,displayName:'Pessoa 1'},{id:2,displayName:'Pessoa 2'},{id:99,displayName:'Pingo',username:'pingo',isBot:true}]};
window.App={getState:()=>app,toast:(m)=>{(window.toasts||=[]).push(m)},openServer:async()=>{},openChannel:async()=>{app.activeChannelId=1;Call.syncContext();},openDM:()=>{}};
window.Settings={getMediaSettings:()=>({}),refreshDevices(){}};window.Sounds={play(){},stopLoop(){},startLoop(){}};
window.ChatSocket={socket:{emit:(e,d)=>signal(e,d)},joinServerCall:(d,cb)=>signal('join',d).then(cb),leaveServerCall:d=>signal('leave',d),sendServerCallOffer:d=>signal('offer',d),sendServerCallAnswer:d=>signal('answer',d),sendServerCallIce:d=>signal('ice',d)};
</script><script src="/js/camera-filters.js"></script><script src="/js/call-ui.js"></script><script src="/js/call.js"></script><script src="/js/icons.js"></script><script>Call.init();</script></body></html>`;
const server = http.createServer((req, res) => {
  const u = new URL(req.url, "http://localhost");
  if (u.pathname === "/") {
    res.setHeader("Content-Type", "text/html");
    return res.end(fixture);
  }
  if (u.pathname === "/api/webrtc/config") {
    res.setHeader("Content-Type", "application/json");
    return res.end(JSON.stringify({ iceServers: [] }));
  }
  const file = path.join(root, "client", u.pathname);
  if (!file.startsWith(path.join(root, "client")) || !fs.existsSync(file)) {
    res.writeHead(404);
    return res.end();
  }
  res.setHeader(
    "Content-Type",
    file.endsWith(".js")
      ? "application/javascript"
      : file.endsWith(".css")
        ? "text/css"
        : "application/octet-stream",
  );
  res.end(fs.readFileSync(file));
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const url = "http://127.0.0.1:" + server.address().port;
const browser = await chromium.launch({
  executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe",
  headless: true,
  args: [
    "--use-fake-device-for-media-stream",
    "--use-fake-ui-for-media-stream",
    "--autoplay-policy=no-user-gesture-required",
    "--enable-precise-memory-info",
  ],
});
const pages = new Map(),
  joined = new Set(),
  errors = [],
  results = {};
let bot = null;
function deliver(id, method, data) {
  const p = pages.get(Number(id));
  if (p)
    setImmediate(() =>
      p
        .evaluate(({ method, data }) => window.Call[method](data), {
          method,
          data,
        })
        .catch((e) => errors.push(String(e))),
    );
}
async function newPage(id, width = 390) {
  const context = await browser.newContext({
    permissions: ["camera", "microphone"],
    viewport: { width, height: 844 },
  });
  const page = await context.newPage();
  pages.set(id, page);
  page.on("pageerror", (e) => errors.push(e.message));
  await page.exposeFunction("signal", async (type, d) => {
    if (type === "join") {
      const peers = [...joined].filter((x) => x !== id);
      joined.add(id);
      for (const x of peers)
        deliver(x, "handleServerUserJoined", {
          userId: id,
          serverId: 1,
          channelId: 1,
        });
      return { ok: true, peers };
    }
    if (type === "server-call:media-state") {
      for (const x of joined)
        if (x !== id)
          deliver(x, "handleServerMediaState", { ...d, userId: id });
      return;
    }
    if (type === "leave") {
      joined.delete(id);
      for (const x of joined)
        deliver(x, "handleServerUserLeft", {
          userId: id,
          serverId: 1,
          channelId: 1,
        });
      return;
    }
    if (["offer", "answer", "ice"].includes(type)) {
      if (Number(d.toUserId) === 99 && bot) {
        if (type === "answer") await bot.answer(d.sdp);
        if (type === "ice") await bot.ice(d.candidate);
        return;
      }
      deliver(
        d.toUserId,
        {
          offer: "handleServerOffer",
          answer: "handleServerAnswer",
          ice: "handleServerIce",
        }[type],
        { ...d, fromUserId: id },
      );
    }
  });
  await page.goto(url + "/?id=" + id);
  await page.waitForFunction(() => !!window.Call?.getMediaDiagnostics);
  return page;
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
try {
  const a = await newPage(1);
  await a.evaluate(() => Call.startServerCall(1, 1, "audio"));
  await a.waitForFunction(() => Call.getState().inCall);
  assert.match(
    await a.locator("#call-connection-status").innerText(),
    /Aguardando/,
  );
  results.solo = "waiting";
  await a.locator("#call-toggle-cam").click();
  await a.waitForFunction(
    () => Call.getMediaDiagnostics().camera.preview === "live",
  );
  results.preview = await a.evaluate(() => Call.getMediaDiagnostics());
  assert(results.preview.camera.videoWidth > 0);
  for (const width of [360, 390, 414, 1280]) {
    await a.setViewportSize({ width, height: width === 1280 ? 800 : 844 });
    await wait(100);
    const bounds = await a.evaluate(() => {
      const rect = (id) => {
        const r = document.getElementById(id).getBoundingClientRect();
        return {
          x: r.x,
          y: r.y,
          w: r.width,
          h: r.height,
          right: r.right,
          bottom: r.bottom,
        };
      };
      const b = rect("call-bar"),
        p = rect("call-self-preview"),
        c = document.querySelector(".call-controls").getBoundingClientRect();
      return {
        bar: b,
        pip: p,
        controlTop: c.top,
        overflow: document.body.scrollWidth > innerWidth,
        buttons: [
          ...document.querySelectorAll(
            "#call-bar .call-controls>button,#call-bar .call-controls .call-control-group",
          ),
        ]
          .filter((x) => getComputedStyle(x).display !== "none")
          .map((x) => ({
            x: x.getBoundingClientRect().x,
            right: x.getBoundingClientRect().right,
          })),
      };
    });
    assert(bounds.pip.w > 0 && bounds.pip.bottom <= bounds.controlTop + 1);
    assert(bounds.buttons.every((b) => b.x >= 0 && b.right <= width + 1));
    results["layout" + width] = bounds;
    await a.screenshot({ path: path.join(out, "solo-" + width + ".png") });
  }
  await a.setViewportSize({ width: 390, height: 844 });
  // Drag: limites seguros após gesto e rotação.
  const pip = await a.locator("#call-self-preview").boundingBox();
  await a.mouse.move(pip.x + 20, pip.y + 70);
  await a.mouse.down();
  await a.mouse.move(-100, -100, { steps: 5 });
  await a.mouse.up();
  const dragged = await a.locator("#call-self-preview").boundingBox();
  assert(dragged.x >= 7 && dragged.y >= 70);
  results.drag = dragged;
  const oldTrack = await a.evaluate(() => {
    window.oldCamera = Call.getState().localStream.getVideoTracks()[0];
    return oldCamera.readyState;
  });
  assert.equal(oldTrack, "live");
  await a.locator("#call-toggle-cam").click();
  assert.equal(await a.evaluate(() => oldCamera.readyState), "ended");
  assert.equal(
    await a.evaluate(() => Call.getMediaDiagnostics().camera.preview),
    "off",
  );
  await a.locator("#call-toggle-cam").click();
  await a.waitForFunction(
    () => Call.getMediaDiagnostics().camera.preview === "live",
  );
  results.cameraOffOn = "passed";
  await a.locator("#call-more-controls").click();
  await a.locator("#call-toggle-filters").click();
  await a.evaluate(() => {
    const t = Call.getState().localStream.getVideoTracks()[0];
    const read = t.getSettings.bind(t);
    t.getSettings = () => ({ ...read(), facingMode: "environment" });
  });
  await a.locator(".call-filter-chip").filter({ hasText: "Cinema" }).click();
  await a.waitForFunction(() => WifiCordFilters.getPerfInfo().loops.render);
  assert.equal(
    await a.evaluate(() => WifiCordFilters.getPerfInfo().mirrored),
    false,
  );
  results.rearCameraOrientation = "passed (facingMode injection)";
  await a.locator(".call-minimize").click();
  await a.waitForFunction(() => WifiCordFilters.getPerfInfo().suspended);
  assert.equal(
    await a.evaluate(() => WifiCordFilters.getPerfInfo().loops.render),
    false,
  );
  await a.locator("#mini-call-dock span").click();
  await a.waitForFunction(() => !WifiCordFilters.getPerfInfo().suspended);
  results.idleMinimizedFilterSuspends = true;
  if (
    await a
      .locator("#call-filters-tray")
      .getAttribute("class")
      .then((x) => x.includes("hidden"))
  )
    await a.locator("#call-toggle-filters").click();
  await a.locator(".call-filter-chip").filter({ hasText: "Original" }).click();
  await a.locator(".call-minimize").click();
  await a.locator("#mini-call-dock span").click();
  await a.locator("#call-more-controls").click();
  await a.setViewportSize({ width: 844, height: 390 });
  await wait(100);
  const landscape = await a.locator("#call-bar").boundingBox();
  assert(landscape.width === 844 && landscape.height === 390);
  results.landscape = landscape;
  await a.setViewportSize({ width: 390, height: 844 });
  await a.emulateMedia({ reducedMotion: "reduce" });
  assert.equal(
    await a
      .locator("#call-self-preview video")
      .evaluate((e) => getComputedStyle(e).transitionDuration),
    "0s",
  );
  await a.emulateMedia({ reducedMotion: "no-preference" });
  results.reducedMotion = true;
  const b = await newPage(2, 414);
  await b.evaluate(() => Call.startServerCall(1, 1, "video"));
  await a.waitForFunction(
    () =>
      [...Call.getState().groupPeers.values()].some(
        (p) => p.pc.connectionState === "connected",
      ),
    {},
    { timeout: 20000 },
  );
  await b.waitForFunction(
    () =>
      [...Call.getState().groupPeers.values()].some(
        (p) => p.pc.connectionState === "connected",
      ),
    {},
    { timeout: 20000 },
  );
  assert.equal(
    await a.locator("#call-connection-status").innerText(),
    "Conectado",
  );
  await a.waitForFunction(
    () =>
      [...Call.getState().groupPeers.values()].some((p) => p.audioReceiving),
    {},
    { timeout: 15000 },
  );
  await a.bringToFront();
  let frames = [];
  for (let i = 0; i < 100; i++) {
    frames = await a.evaluate(async () => {
      const samples = [];
      for (const p of Call.getState().groupPeers.values()) {
        const st = await p.pc.getStats();
        st.forEach((r) => {
          if (r.type === "inbound-rtp" && r.kind === "video")
            samples.push(r.framesDecoded || 0);
        });
      }
      return samples;
    });
    if (frames.some((x) => x > 0)) break;
    await wait(100);
  }
  assert(frames.some((n) => n > 0));
  results.realWebRTC = {
    frames,
    connection: await a.locator("#call-connection-status").innerText(),
  };
  results.trackMapping = await a.evaluate(() =>
    [...Call.getState().groupPeers.values()].map((p) => ({
      transceivers: p.pc
        .getTransceivers()
        .map((t, i) => ({
          i,
          mid: t.mid,
          kind: t.receiver.track.kind,
          sender: t.sender.track?.id,
          receiver: t.receiver.track.id,
          muted: t.receiver.track.muted,
        })),
      camera: p.cameraTrack?.id,
      screen: p.screenTrack?.id,
    })),
  );
  await a.waitForFunction(
    () => !Call.getState().groupPeers.get("2").screenTrack,
  );
  assert.equal(
    await a.evaluate(
      () => Call.getState().groupPeers.get("2").mediaState.screen,
    ),
    false,
  );
  results.noFalseScreen = true;
  // Troca do dispositivo sintético: exige uma nova track e encerra a antiga.
  await a.locator("#call-cam-menu").click();
  await a.locator("#call-cam-devices button").first().click();
  await a.waitForFunction(
    () => Call.getMediaDiagnostics().camera.preview === "live",
  );
  results.cameraDeviceSwitch = true;
  // Compartilhamento usa canvas sintético; transporte WebRTC permanece real.
  await b.evaluate(() => {
    window.testScreen = document.createElement("canvas");
    testScreen.width = 640;
    testScreen.height = 360;
    const c = testScreen.getContext("2d");
    window.screenTicker = setInterval(() => {
      c.fillStyle = "#284868";
      c.fillRect(0, 0, 640, 360);
      c.fillStyle = "white";
      c.font = "30px sans-serif";
      c.fillText("Tela de teste " + Date.now(), 30, 80);
    }, 50);
    navigator.mediaDevices.getDisplayMedia = async () =>
      testScreen.captureStream(20);
  });
  await b.locator("#call-more-controls").click();
  await b.locator("#call-toggle-screen").click();
  await a.waitForFunction(
    () => !!Call.getState().groupPeers.get("2")?.screenTrack,
    {},
    { timeout: 10000 },
  );
  results.screenShareTransport = true;
  // Uma pausa de RTP não troca a tela por avatar nem recria o decoder.
  const pauseResult = await a.evaluate(() => {
    const peer=Call.getState().groupPeers.get("2");
    const track=peer.screenTrack;
    const video=document.querySelector(".server-call-tile.is-presenting video");
    const stream=video.srcObject;
    Object.defineProperty(track,"muted",{configurable:true,get:()=>true});
    track.dispatchEvent(new Event("mute"));
    Call.handleServerUserJoined({serverId:1,channelId:1,userId:2});
    const result={
      retained:peer.screenTrack===track && video.srcObject===stream,
      avatarHidden:getComputedStyle(video.parentElement.querySelector(".server-call-tile-avatar")).display==="none",
      videoVisible:getComputedStyle(video).display!=="none"
    };
    delete track.muted;
    track.dispatchEvent(new Event("unmute"));
    return result;
  });
  assert.deepEqual(pauseResult,{retained:true,avatarHidden:true,videoVisible:true});
  results.transientScreenPause=pauseResult;
  await a.locator(".call-presentation-only").click();
  await wait(4500);
  const focused=await a.evaluate(()=>{
    const bar=document.getElementById("call-bar");
    const v=document.querySelector(".server-call-tile.is-presenting video");
    const r=v.getBoundingClientRect();
    return {
      active:bar.classList.contains("presentation-only"),
      selfHidden:getComputedStyle(document.getElementById("call-self-preview")).display==="none",
      controlsHidden:getComputedStyle(bar.querySelector(".call-controls")).display==="none",
      fills:Math.abs(r.width-innerWidth)<3 && Math.abs(r.height-innerHeight)<3
    };
  });
  assert.deepEqual(focused,{active:true,selfHidden:true,controlsHidden:true,fills:true});
  await a.screenshot({path:path.join(out,"presentation-only-mobile.png")});
  await a.setViewportSize({width:1280,height:720});
  await wait(300);
  await a.screenshot({path:path.join(out,"presentation-only-desktop.png")});
  assert(await a.locator("#call-bar").evaluate(e=>e.classList.contains("presentation-only")));
  await a.locator(".call-presentation-only").click();
  results.persistentPresentation=focused;

  await b.locator("#call-toggle-screen").click();
  await a.waitForFunction(
    () => !Call.getState().groupPeers.get("2")?.screenTrack,
  );
  await b.evaluate(() => clearInterval(screenTicker));
  results.screenRestoresCamera = true;
  // Elementos estáveis: uma atualização de presença não recria o decoder.
  await a.evaluate(
    () =>
      (window.originalVideo = document.querySelector(
        "#server-call-grid video",
      )),
  );
  await a.evaluate(() =>
    Call.handleServerUserJoined({ serverId: 1, channelId: 1, userId: 2 }),
  );
  assert.equal(
    await a.evaluate(
      () => originalVideo === document.querySelector("#server-call-grid video"),
    ),
    true,
  );
  results.stableTiles = true;
  await a.locator(".call-minimize").click();
  assert.equal(await a.locator("#call-bar").isVisible(), false);
  assert.equal(await a.evaluate(() => Call.getState().inCall), true);
  await a.locator("#mini-call-dock span").click();
  await a.waitForFunction(
    () => !document.getElementById("call-bar").classList.contains("hidden"),
  );
  results.minimizeRestore = true;
  // Filtro sem MediaPipe: desativar deve remover o canvas e voltar à track crua.
  await a.locator("#call-more-controls").click();
  await a.locator("#call-toggle-filters").click();
  await a.locator(".call-filter-chip").filter({ hasText: "Cinema" }).click();
  await a.waitForFunction(() => Call.getState().filterActive);
  assert.equal(await a.evaluate(() => WifiCordFilters.isFilterActive()), true);
  await a.bringToFront();
  await wait(1200);
  results.cinemaCost = await a.evaluate(() => WifiCordFilters.getPerfInfo());
  await a.locator(".call-filter-chip").filter({ hasText: "Original" }).click();
  await a.waitForFunction(() => !Call.getState().filterActive);
  assert.equal(
    await a.evaluate(() => WifiCordFilters.currentOutputTrack === null),
    true,
  );
  results.filtersRelease = true;
  // Negação e ausência de dispositivo sem simular WebRTC: somente a API de captura falha.
  await a.locator("#call-toggle-cam").click();
  await a.evaluate(() => {
    window.realGUM = navigator.mediaDevices.getUserMedia.bind(
      navigator.mediaDevices,
    );
    navigator.mediaDevices.getUserMedia = async () => {
      throw new DOMException("Negada", "NotAllowedError");
    };
  });
  await a.locator("#call-toggle-cam").click();
  assert.equal(
    await a.locator("#call-toggle-cam").getAttribute("aria-pressed"),
    "false",
  );
  assert.match(await a.locator(".call-self-status").innerText(), /Permita/);
  await a.evaluate(
    () =>
      (navigator.mediaDevices.getUserMedia = async () => {
        throw new DOMException("Ausente", "NotFoundError");
      }),
  );
  await a.locator("#call-toggle-cam").click();
  assert.match(
    await a.locator(".call-self-status").innerText(),
    /Nenhuma câmera/,
  );
  await a.evaluate(() => (navigator.mediaDevices.getUserMedia = realGUM));
  await a.locator("#call-toggle-cam").click();
  await a.waitForFunction(
    () => Call.getMediaDiagnostics().camera.preview === "live",
  );
  results.permissionAndAbsent = "passed (fault injection)";

  // Pingo real (werift + FFmpeg + RTP), com tom local em vez de YouTube.
  const backendRequire = createRequire(path.join(root, "package.json"));
  const werift = require(
    path.resolve(".codex/call-test-tools/node_modules/werift"),
  );
  const botIO = {
    sockets: {
      adapter: { rooms: new Map([["server-call:1:1", new Set(["u1", "u2"])]]) },
      sockets: new Map([
        ["u1", { userId: 1 }],
        ["u2", { userId: 2 }],
      ]),
    },
    to(room) {
      return {
        emit(name, data) {
          if (room.startsWith("user:"))
            deliver(
              Number(room.slice(5)),
              {
                "server-call:offer": "handleServerOffer",
                "server-call:ice": "handleServerIce",
              }[name],
              data,
            );
          else if (name === "server-call:presence")
            for (const uid of joined)
              deliver(uid, "handleServerPresence", data);
          else if (name === "server-call:user-left")
            for (const uid of joined)
              deliver(uid, "handleServerUserLeft", data);
        },
      };
    },
  };
  const sandbox = {
    require: (n) =>
      n === "werift"
        ? werift
        : n === "./pingoBot"
          ? {
              getPingoId: () => 99,
              ensurePingoUser: () => ({ id: 99, avatar_url: null }),
              reply() {},
            }
          : backendRequire(n),
    module: { exports: {} },
    __dirname: path.join(root, "server/services"),
    process,
    console,
    Buffer,
    setTimeout,
    clearTimeout,
  };
  vm.createContext(sandbox);
  vm.runInContext(
    fs.readFileSync("server/services/pingoVoice.js", "utf8") +
      "\nmodule.exports.test={getOrCreateSession,ensureUdpSocket,connectToUser,publishVoicePresence,teardownSession};",
    sandbox,
  );
  const api = sandbox.module.exports,
    test = api.test,
    session = test.getOrCreateSession(1, 1);
  session.io = botIO;
  session.current = { title: "Tom de teste 440 Hz", url: null };
  bot = {
    answer: (d) => api.handleAnswer(1, 1, 1, d),
    ice: (d) => api.handleIce(1, 1, 1, d),
  };
  // Cada ouvinte responde com seu próprio ID, como no Socket.IO real.
  for (const [uid, page] of pages) {
    await page.exposeFunction("botAnswer", (d) =>
      api.handleAnswer(1, 1, uid, d),
    );
    await page.exposeFunction("botIce", (d) => api.handleIce(1, 1, uid, d));
    await page.evaluate(() => {
      const answer = ChatSocket.sendServerCallAnswer,
        ice = ChatSocket.sendServerCallIce;
      ChatSocket.sendServerCallAnswer = (d) =>
        Number(d.toUserId) === 99 ? botAnswer(d.sdp) : answer(d);
      ChatSocket.sendServerCallIce = (d) =>
        Number(d.toUserId) === 99 ? botIce(d.candidate) : ice(d);
    });
  }
  await test.ensureUdpSocket(session);
  await Promise.all([
    test.connectToUser(botIO, session, 1),
    test.connectToUser(botIO, session, 2),
  ]);
  session.ffmpeg = spawn(
    backendRequire("ffmpeg-static"),
    [
      "-loglevel",
      "error",
      "-re",
      "-f",
      "lavfi",
      "-i",
      "sine=frequency=440:sample_rate=48000:duration=30",
      "-ac",
      "2",
      "-c:a",
      "libopus",
      "-b:a",
      "128k",
      "-application",
      "audio",
      "-frame_duration",
      "20",
      "-f",
      "rtp",
      "rtp://127.0.0.1:" + session.udpPort,
    ],
    { stdio: "ignore" },
  );
  test.publishVoicePresence(session, true);
  await a.waitForFunction(
    () => Call.getState().groupPeers.get("99")?.audioReceiving,
    {},
    { timeout: 25000 },
  );
  await b.waitForFunction(
    () => Call.getState().groupPeers.get("99")?.audioReceiving,
    {},
    { timeout: 25000 },
  );
  results.pingoRealTransport = {
    listeners: 2,
    source: "synthetic sine via production connectToUser/UDP handler",
    title: await a.locator(".is-bot .call-music-title").innerText(),
  };
  await a.locator(".is-bot input").evaluate((el) => {
    el.value = "25";
    el.dispatchEvent(new Event("input", { bubbles: true }));
  });
  assert.equal(
    await a.evaluate(
      () => Call.getState().groupPeers.get("99").audioStreams[0].volume,
    ),
    0.25,
  );
  results.pingoVolume = true;
  const c = await newPage(3, 360);
  await c.evaluate(() => Call.startServerCall(1, 1, "audio"));
  await a.waitForFunction(
    () =>
      Call.getState().groupPeers.get("3")?.pc.connectionState === "connected",
    {},
    { timeout: 20000 },
  );
  await a.bringToFront();
  await a.locator("#call-self-preview .call-self-expand").click();
  await a.locator("#call-self-preview .call-self-expand").click();
  await a.evaluate(() => {
    const e = document.getElementById("call-self-preview");
    e.style.left = "";
    e.style.top = "";
    e.style.right = "";
    e.style.bottom = "";
  });
  for (const width of [360, 390, 414, 1280]) {
    await a.setViewportSize({ width, height: width === 1280 ? 800 : 844 });
    await wait(250);
    assert.equal(await a.locator(".server-call-tile").count(), 3);
    await a.screenshot({
      path: path.join(out, "group-pingo-" + width + ".png"),
    });
  }
  const cdp = await a.context().newCDPSession(a);
  await cdp.send("Performance.enable");
  const metrics = async () =>
    Object.fromEntries(
      (await cdp.send("Performance.getMetrics")).metrics.map((x) => [
        x.name,
        x.value,
      ]),
    );
  const m0 = await metrics();
  await wait(3000);
  const m1 = await metrics();
  results.performance = {
    sampleSeconds: 3,
    mainThreadTaskSeconds: +(m1.TaskDuration - m0.TaskDuration).toFixed(4),
    jsHeapBytes: m1.JSHeapUsedSize,
  };
  await c.locator("#call-hangup").click();
  test.teardownSession(session);
  await a.waitForFunction(() => !Call.getState().groupPeers.has("99"));
  results.pingoDeparture = true;
  await b.locator("#call-hangup").click();
  await a.waitForFunction(() => Call.getState().groupPeers.size === 0);
  assert.match(
    await a.locator("#call-connection-status").innerText(),
    /Aguardando/,
  );
  results.departure = true;
  // Pedido de câmera pendente ao encerrar: track recém-adquirida precisa parar.
  await a.locator("#call-toggle-cam").click();
  await a.evaluate(() => {
    window.resolveCapture = null;
    navigator.mediaDevices.getUserMedia = () =>
      new Promise((r) => (resolveCapture = r));
  });
  await a.locator("#call-toggle-cam").click();
  await a.locator("#call-hangup").click();
  await a.evaluate(async () => {
    window.late = await realGUM({ video: true });
    resolveCapture(late);
  });
  await wait(150);
  assert.equal(
    await a.evaluate(() => late.getVideoTracks()[0].readyState),
    "ended",
  );
  await a.evaluate(() => (navigator.mediaDevices.getUserMedia = realGUM));
  results.lateCaptureReleased = true;
  results.afterEnd = await a.evaluate(() => ({
    inCall: Call.getState().inCall,
    local: Call.getState().localStream,
    preview: Call.getMediaDiagnostics(),
    filters: WifiCordFilters.getPerfInfo(),
    audio: document.querySelectorAll("audio[data-call-peer]").length,
    mascotHidden:
      getComputedStyle(document.querySelector(".pingo-root")).visibility ===
      "hidden",
  }));
  assert.equal(results.afterEnd.local, null);
  assert.equal(results.afterEnd.audio, 0);
  assert.equal(results.afterEnd.preview.statsTimer, false);
  assert.equal(results.afterEnd.mascotHidden, false);
  for (let i = 0; i < 3; i++) {
    await a.evaluate(() => Call.startServerCall(1, 1, "video"));
    await a.waitForFunction(
      () => Call.getMediaDiagnostics().camera.preview === "live",
    );
    await a.locator("#call-hangup").click();
  }
  results.reentryCycles = 3;
  await a.evaluate(() => Call.startServerCall(1, 1, "audio"));
  await a.evaluate(() => {
    Call.init();
    Call.init();
  });
  await a.locator("#call-toggle-mic").click();
  await a.evaluate(() => Call.handleNativeAction('unmute'));
  assert.equal(await a.evaluate(() => Call.getState().localStream.getAudioTracks()[0].enabled), true);
  await a.evaluate(() => Call.handleNativeAction('mute'));
  assert.equal(
    await a.evaluate(
      () => Call.getState().localStream.getAudioTracks()[0].enabled,
    ),
    false,
  );
  await a.locator("#call-hangup").click();
  results.initIdempotent = true;
  results.nativeNotificationActions = 'mute/unmute usam as tracks reais';
  const post = await metrics();
  results.performance.jsHeapAfterCycles = post.JSHeapUsedSize;
  results.performanceNote =
    "Heap instantaneo sem forcar GC; nao prova ausencia de vazamento";
  results.errors = errors;
  assert.equal(errors.length, 0);
} catch (e) {
  results.failure = e.stack;
  results.errors = errors;
  process.exitCode = 1;
  for (const [id, p] of pages)
    try {
      await p.screenshot({ path: path.join(out, "failure-" + id + ".png") });
    } catch {}
} finally {
  fs.writeFileSync(
    path.join(out, "results.json"),
    JSON.stringify(results, null, 2),
  );
  console.log(JSON.stringify(results, null, 2));
  await browser.close();
  await new Promise((r) => server.close(r));
}
