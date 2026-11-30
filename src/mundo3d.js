/* Rapha Vanti · Mundo 3D das páginas Projetos e SaaS.
   Um robozinho original (nas cores da marca) chega voando na nave (o logo deitado, em 3D),
   salta na passarela e entra no cenário conforme a rolagem.
   Ao escolher uma estação, a nave volta, ele sobe nela e cai dentro do projeto.
   Versão anterior (logo em pé, robô começando em cima dele): tag git robo-antes-da-nave.

   Código-fonte. O arquivo usado pelo site é js/mundo3d.js, gerado com:
     npm run build:3d
   Quem pede menos movimento (sistema ou botão ◐), ou não tem WebGL,
   recebe a página em lista, sem 3D. */
import {
  WebGLRenderer, Scene, Color, FogExp2, PerspectiveCamera, HemisphereLight, DirectionalLight,
  PointLight, Group, Mesh, MeshStandardMaterial, MeshLambertMaterial, MeshBasicMaterial, SphereGeometry, CapsuleGeometry,
  CylinderGeometry, ConeGeometry, OctahedronGeometry, Shape, ExtrudeGeometry, TorusGeometry, PlaneGeometry, CircleGeometry,
  RingGeometry, BoxGeometry, BufferGeometry, Float32BufferAttribute, Points, PointsMaterial,
  CanvasTexture, TextureLoader, SRGBColorSpace, AdditiveBlending, DoubleSide, Raycaster, Vector2,
  Vector3, GridHelper, InstancedMesh, Object3D, MathUtils, Shape, Path, ExtrudeGeometry
} from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { LOGO_FORMA } from "./logo-forma.js";

const raiz = document.documentElement;
const canvas = document.getElementById("mundo-canvas");
const secoes = Array.from(document.querySelectorAll("[data-trecho]"));
const estacoes = Array.from(document.querySelectorAll(".estacao"));
const painel = document.getElementById("painel");
const painelCorpo = document.getElementById("painel-corpo");
const medidor = document.getElementById("medidor-valor");
const pontosHud = Array.from(document.querySelectorAll(".hud__ponto"));

const sistemaCalmo = matchMedia("(prefers-reduced-motion: reduce)");
const celular = matchMedia("(max-width: 760px), (pointer: coarse)").matches;
const calmo = () => sistemaCalmo.matches || raiz.classList.contains("calmo");

/* ---------- painel de detalhes (funciona com ou sem 3D) ---------- */
let aoFecharPainel = null;
function abrirPainel(i) {
  const tpl = estacoes[i].querySelector("template");
  painelCorpo.replaceChildren(tpl.content.cloneNode(true));
  painel.style.setProperty("--cor", estacoes[i].dataset.cor || "#ce3073");
  if (painel.showModal) painel.showModal(); else painel.setAttribute("open", "");
  painel.querySelector(".painel__fechar").focus();
}
painel.querySelector(".painel__fechar").addEventListener("click", () => painel.close());
painel.addEventListener("click", (e) => { if (e.target === painel) painel.close(); });
painel.addEventListener("close", () => { if (aoFecharPainel) aoFecharPainel(); });

estacoes.forEach((est, i) => {
  est.querySelector(".estacao__entrar").addEventListener("click", () => {
    if (mundo) mundo.entrar(i); else abrirPainel(i);
  });
});
pontosHud.forEach((p, i) => p.addEventListener("click", () => {
  estacoes[i].scrollIntoView({ behavior: calmo() ? "auto" : "smooth", block: "start" });
}));

/* ---------- liga ou desliga o 3D ---------- */
function temWebGL() {
  try { const c = document.createElement("canvas"); return !!(c.getContext("webgl2") || c.getContext("webgl")); }
  catch (e) { return false; }
}
let mundo = null;
function decidir() {
  const usar3d = !calmo() && temWebGL();
  raiz.classList.toggle("com-3d", usar3d);
  raiz.classList.toggle("sem-3d", !usar3d);
  if (usar3d && !mundo) mundo = criarMundo();
  if (mundo) mundo.pausar(!usar3d);
}
document.addEventListener("rv:calmo", decidir);
sistemaCalmo.addEventListener?.("change", decidir);
decidir();

/* ===================================================================== */
function criarMundo() {
  const COR = {
    fundo: 0x1a1416, grafite: 0x332d2d, rosa: 0xce3073, rosaClaro: 0xd97eb9,
    off: 0xf8f7f3, amarelo: 0xfffea3, vinho: 0x6a0e07, bege: 0xe8d9bc
  };
  const GAP = 34;                       // distância entre estações (eixo -Z)
  const VMAX = 13 / GAP, ACEL = 22 / GAP, FREIO = 16 / GAP;   // corrida: 13 m/s
  const N = estacoes.length;
  const FIM = -(N + 1) * GAP;

  // nitidez: começa alta e só desce um degrau por vez se o aparelho não acompanhar
  const degraus = (celular ? [1.75, 1.5, 1.25] : [1.6, 1.3, 1]).filter((d, i) => i === 0 || d < devicePixelRatio);
  let degrau = 0;
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(devicePixelRatio, degraus[0]));
  // no celular o cenário usa um material mais leve (sem reflexo metálico)
  function matCenario(o) {
    if (!celular) return new MeshStandardMaterial(o);
    const { roughness, metalness, ...resto } = o;
    return new MeshLambertMaterial(resto);
  }
  renderer.outputColorSpace = SRGBColorSpace;

  const cena = new Scene();
  cena.background = new Color(COR.fundo);
  cena.fog = new FogExp2(COR.fundo, 0.024);

  const camera = new PerspectiveCamera(55, 1, 0.1, 260);
  camera.position.set(0, 4, 10);

  cena.add(new HemisphereLight(0xfff2f6, COR.vinho, 1.0));
  const sol = new DirectionalLight(COR.off, 1.6); sol.position.set(4, 10, 6); cena.add(sol);
  const luzBot = new PointLight(0xfff6f0, 9, 10, 1.6); cena.add(luzBot);

  /* ---------- chão: grade neon + estrada de placas ---------- */
  const grade = new GridHelper(420, 140, COR.rosa, COR.vinho);
  grade.position.set(0, -0.62, FIM / 2);
  grade.material.transparent = true; grade.material.opacity = 0.35;
  cena.add(grade);

  const placas = new InstancedMesh(new BoxGeometry(1.5, 0.18, 1.5),
    matCenario({ color: COR.grafite, roughness: 0.35, metalness: 0.4, emissive: COR.rosa, emissiveIntensity: 0.06 }),
    Math.ceil((-FIM + 14) / 1.75) * 2);
  {
    const o = new Object3D(); let k = 0;
    for (let z = 8; z > FIM - 6; z -= 1.75) for (const x of [-0.82, 0.82]) {
      o.position.set(x, -0.5, z); o.updateMatrix(); placas.setMatrixAt(k++, o.matrix);
    }
    placas.count = k;
  }
  cena.add(placas);
  // linhas de luz nas bordas da estrada
  for (const x of [-1.72, 1.72]) {
    const fio = new Mesh(new BoxGeometry(0.06, 0.06, -FIM + 16), new MeshBasicMaterial({ color: COR.rosaClaro }));
    fio.position.set(x, -0.38, FIM / 2 - 2); cena.add(fio);
  }

  /* ---------- arcos: o "túnel" que dá a sensação de entrar ---------- */
  const arcos = [];
  const passoArco = celular ? 9 : 6;
  for (let z = -4, k = 0; z > FIM - 10; z -= passoArco, k++) {
    const raio = 6.5 + (k % 3) * 0.6;
    const arco = new Mesh(new TorusGeometry(raio, k % 4 === 0 ? 0.09 : 0.045, 6, 64, Math.PI),
      new MeshBasicMaterial({ color: k % 2 ? COR.rosaClaro : COR.rosa, transparent: true, opacity: 0.85 }));
    arco.position.set(0, -0.5, z);
    cena.add(arco); arcos.push(arco);
  }

  /* ---------- céu: estrelas e faíscas ---------- */
  {
    const n = celular ? 500 : 1400, pos = [], cor = [];
    const paleta = [new Color(COR.amarelo), new Color(COR.off), new Color(COR.rosaClaro), new Color(COR.rosa)];
    for (let i = 0; i < n; i++) {
      const x = (Math.random() - 0.5) * 120, y = Math.random() * 46 - 4, z = 20 - Math.random() * (-FIM + 60);
      if (Math.abs(x) < 4 && y < 6) continue;      // nada em cima da estrada
      pos.push(x, y, z); const c = paleta[i % 4]; cor.push(c.r, c.g, c.b);
    }
    const g = new BufferGeometry();
    g.setAttribute("position", new Float32BufferAttribute(pos, 3));
    g.setAttribute("color", new Float32BufferAttribute(cor, 3));
    cena.add(new Points(g, new PointsMaterial({ size: 0.16, vertexColors: true, transparent: true, opacity: 0.9, depthWrite: false })));
  }
  // cubinhos flutuando
  const cubos = new InstancedMesh(new BoxGeometry(0.5, 0.5, 0.5),
    matCenario({ color: COR.vinho, emissive: COR.rosa, emissiveIntensity: 0.35, roughness: 0.4 }), celular ? 30 : 70);
  const dadosCubos = [];
  {
    for (let i = 0; i < cubos.count; i++) {
      const lado = Math.random() < 0.5 ? -1 : 1;
      dadosCubos.push({ x: lado * (8 + Math.random() * 18), y: 1 + Math.random() * 12, z: 10 - Math.random() * (-FIM + 20),
        s: 0.4 + Math.random() * 1.4, r: Math.random() * 6, v: 0.2 + Math.random() * 0.6 });
    }
    cena.add(cubos);
  }

  /* ---------- textura de texto para as telas das estações ---------- */
  function textoQuebrado(ctx, texto, x, y, larg, alt) {
    const palavras = texto.split(" "); let linha = "", yy = y;
    for (const p of palavras) {
      const teste = linha ? linha + " " + p : p;
      if (ctx.measureText(teste).width > larg && linha) { ctx.fillText(linha, x, yy); linha = p; yy += alt; }
      else linha = teste;
    }
    ctx.fillText(linha, x, yy); return yy;
  }
  function desenharTela(est, i) {
    const c = document.createElement("canvas"); c.width = 1024; c.height = 640;
    const ctx = c.getContext("2d"), d = est.dataset, cor = d.cor || "#ce3073";
    const g = ctx.createLinearGradient(0, 0, 1024, 640);
    g.addColorStop(0, "#2a2223"); g.addColorStop(1, "#140f10");
    ctx.fillStyle = g; ctx.fillRect(0, 0, 1024, 640);
    ctx.strokeStyle = "rgba(248,247,243,.06)"; ctx.lineWidth = 1;
    for (let x = 0; x < 1024; x += 32) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 640); ctx.stroke(); }
    for (let y = 0; y < 640; y += 32) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(1024, y); ctx.stroke(); }
    // cantoneiras
    ctx.strokeStyle = cor; ctx.lineWidth = 6;
    for (const [x, y, sx, sy] of [[28, 28, 1, 1], [996, 28, -1, 1], [28, 612, 1, -1], [996, 612, -1, -1]]) {
      ctx.beginPath(); ctx.moveTo(x, y + 44 * sy); ctx.lineTo(x, y); ctx.lineTo(x + 44 * sx, y); ctx.stroke();
    }
    ctx.fillStyle = "rgba(248,247,243,.6)"; ctx.font = "700 26px 'JetBrains Mono', monospace";
    ctx.fillText(d.rotulo || "// " + String(i + 1).padStart(2, "0"), 70, 98);
    // selo de status
    ctx.font = "700 24px 'JetBrains Mono', monospace";
    const st = (d.status || "").toUpperCase(), ls = ctx.measureText(st).width + 44;
    ctx.fillStyle = d.statusCor || cor; roundRect(ctx, 954 - ls, 64, ls, 48, 24); ctx.fill();
    ctx.fillStyle = "#1c1818"; ctx.fillText(st, 976 - ls, 97);
    // número gigante vazado
    ctx.font = "800 260px Unbounded, 'Arial Black', sans-serif";
    ctx.strokeStyle = "rgba(217,126,185,.22)"; ctx.lineWidth = 3;
    ctx.strokeText(String(i + 1).padStart(2, "0"), 560, 600);
    // título
    ctx.fillStyle = "#f8f7f3"; ctx.font = "800 84px Unbounded, 'Arial Black', sans-serif";
    const yFim = textoQuebrado(ctx, d.titulo, 70, 232, 860, 94);
    ctx.fillStyle = cor; ctx.font = "400 40px Yellowtail, cursive";
    ctx.fillText(d.subtitulo || "", 74, yFim + 74);
    ctx.fillStyle = "rgba(248,247,243,.75)"; ctx.font = "700 24px 'JetBrains Mono', monospace";
    ctx.fillText("clique para entrar ↵", 70, 584);
    const tex = new CanvasTexture(c); tex.colorSpace = SRGBColorSpace; tex.anisotropy = 4;
    return tex;
  }
  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }

  /* ---------- estações: ilha + tela flutuante + portal ---------- */
  const telas = [];
  const retrato = innerWidth < innerHeight;
  const dadosEst = estacoes.map((est, i) => {
    const lado = est.dataset.lado === "dir" ? -1 : 1;      // card de um lado, tela do outro
    const x = lado * (retrato ? 2.7 : 5.6), z = -(i + 1) * GAP, cor = new Color(est.dataset.cor || "#ce3073");
    const grupo = new Group(); grupo.position.set(x, 0, z); cena.add(grupo);

    const ilha = new Mesh(new CylinderGeometry(3.4, 2.6, 1.2, 40),
      matCenario({ color: COR.grafite, roughness: 0.5, metalness: 0.3 }));
    ilha.position.y = -1.05; grupo.add(ilha);
    const topoIlha = new Mesh(new CircleGeometry(3.35, 48),
      matCenario({ color: cor, emissive: cor, emissiveIntensity: 0.25, roughness: 0.6 }));
    topoIlha.rotation.x = -Math.PI / 2; topoIlha.position.y = -0.44; grupo.add(topoIlha);
    const borda = new Mesh(new TorusGeometry(3.4, 0.07, 8, 64), new MeshBasicMaterial({ color: cor }));
    borda.rotation.x = Math.PI / 2; borda.position.y = -0.44; grupo.add(borda);

    const tela = new Group(); tela.position.set(retrato ? -lado * 0.8 : 0, 3.1, -1.4); tela.rotation.y = -lado * (retrato ? 0.12 : 0.32);
    if (retrato) tela.scale.setScalar(0.62);
    grupo.add(tela);
    const corpo = new Mesh(new RoundedBoxGeometry(5.4, 3.5, 0.32, 4, 0.14),
      matCenario({ color: 0x120d0e, roughness: 0.25, metalness: 0.5 }));
    tela.add(corpo);
    const face = new Mesh(new PlaneGeometry(5.1, 3.19), new MeshBasicMaterial({ map: desenharTela(est, i), toneMapped: false }));
    face.position.z = 0.17; tela.add(face);
    const aura = new Mesh(new PlaneGeometry(6.2, 4.3), new MeshBasicMaterial({ color: cor, transparent: true, opacity: 0.22, blending: AdditiveBlending, depthWrite: false }));
    aura.position.z = -0.25; tela.add(aura);
    face.userData.estacao = i; corpo.userData.estacao = i;
    telas.push(face, corpo);

    // portal da estação
    const portal = new Mesh(new TorusGeometry(8.2, 0.12, 8, 80, Math.PI), new MeshBasicMaterial({ color: cor, transparent: true, opacity: 0.9 }));
    portal.position.set(-x, -0.5, 0); grupo.add(portal);
    if (!celular) { const luz = new PointLight(cor, 22, 16, 1.4); luz.position.set(0, 3, 2.5); grupo.add(luz); }

    return { grupo, tela, aura, x, z, cor, pouso: new Vector3(x * 0.82, 0, z + 1.9), redesenhar: () => {
      face.material.map.dispose(); face.material.map = desenharTela(est, i); face.material.needsUpdate = true;
    } };
  });
  // as fontes do site chegam depois: redesenha as telas quando estiverem prontas
  document.fonts?.ready.then(() => dadosEst.forEach((d) => d.redesenhar()));

  // portal final
  const portalFim = new Mesh(new TorusGeometry(5, 0.22, 12, 96), new MeshBasicMaterial({ color: COR.amarelo }));
  portalFim.position.set(0, 4.5, FIM - 6); cena.add(portalFim);
  const discoFim = new Mesh(new CircleGeometry(4.8, 64), new MeshBasicMaterial({ color: COR.rosa, transparent: true, opacity: 0.25, blending: AdditiveBlending, depthWrite: false }));
  discoFim.position.copy(portalFim.position); cena.add(discoFim);

  /* ---------- a nave: o logo "Raphaela Vanti" deitado, em 3D, sobre um casco que voa ---------- */
  const plataforma = new Group();
  const chamas = [];
  {
    const casco = new Mesh(new RoundedBoxGeometry(7.6, 0.5, 2.7, 5, 0.24),
      matCenario({ color: COR.grafite, roughness: 0.25, metalness: 0.6 }));
    plataforma.add(casco);
    const quilha = new Mesh(new RoundedBoxGeometry(5.4, 0.4, 1.8, 4, 0.18),
      matCenario({ color: COR.vinho, roughness: 0.4, metalness: 0.3, emissive: COR.vinho, emissiveIntensity: 0.25 }));
    quilha.position.y = -0.36; plataforma.add(quilha);
    const neon = new Mesh(new RoundedBoxGeometry(7.72, 0.07, 2.82, 4, 0.03), new MeshBasicMaterial({ color: COR.rosaClaro }));
    neon.position.y = 0.02; plataforma.add(neon);
    // letras do logo, extrudadas e deitadas no convés
    const formas = LOGO_FORMA.map(([contorno, furos]) => {
      const pontos = (arr) => { const v = []; for (let k = 0; k < arr.length; k += 2) v.push(new Vector2(arr[k], arr[k + 1])); return v; };
      const f = new Shape(pontos(contorno));
      furos.forEach((h) => f.holes.push(new Path(pontos(h))));
      return f;
    });
    const letras = new Mesh(
      new ExtrudeGeometry(formas, { depth: 0.16, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.018, bevelSegments: 2, curveSegments: 4 }),
      [new MeshBasicMaterial({ color: COR.rosa, toneMapped: false }),
       matCenario({ color: COR.rosaClaro, emissive: COR.rosa, emissiveIntensity: 0.35, roughness: 0.4 })]);
    letras.rotation.x = -Math.PI / 2; letras.position.y = 0.25; letras.scale.setScalar(0.96);
    plataforma.add(letras);
    // aletas traseiras e propulsores
    for (const x of [-3.3, 3.3]) {
      const aleta = new Mesh(new BoxGeometry(0.5, 0.5, 0.1), new MeshBasicMaterial({ color: COR.rosa }));
      aleta.position.set(x, 0.42, -1.25); aleta.rotation.z = x > 0 ? -0.5 : 0.5; plataforma.add(aleta);
    }
    for (const x of [-2.4, 0, 2.4]) {
      const bocal = new Mesh(new CylinderGeometry(0.34, 0.42, 0.18, 20), matCenario({ color: COR.grafite, roughness: 0.3, metalness: 0.7 }));
      bocal.position.set(x, -0.6, 0); plataforma.add(bocal);
      const luz = new Mesh(new CircleGeometry(0.3, 20), new MeshBasicMaterial({ color: COR.amarelo, toneMapped: false }));
      luz.rotation.x = Math.PI / 2; luz.position.set(x, -0.7, 0); plataforma.add(luz);
      const chama = new Mesh(new ConeGeometry(0.26, 0.75, 16, 1, true), new MeshBasicMaterial({ color: COR.amarelo, transparent: true, opacity: 0.3, blending: AdditiveBlending, depthWrite: false }));
      chama.rotation.x = Math.PI; chama.position.set(x, -1.08, 0); plataforma.add(chama); chamas.push(chama);
    }
    // "botões" de brilho amarelo nos cantos
    for (const x of [-3.45, 3.45]) {
      const b = new Mesh(new OctahedronGeometry(0.18), new MeshBasicMaterial({ color: COR.amarelo }));
      b.position.set(x, 0.55, 1.0); b.userData.gira = true; plataforma.add(b);
    }
    const brilho = new Mesh(new CircleGeometry(4.2, 48), new MeshBasicMaterial({ color: COR.rosa, transparent: true, opacity: 0.18, blending: AdditiveBlending, depthWrite: false }));
    brilho.rotation.x = -Math.PI / 2; brilho.position.y = -1.5; plataforma.add(brilho);
  }
  const casaPlataforma = new Vector3(0, 5.2, -3.2);
  plataforma.position.copy(casaPlataforma);
  cena.add(plataforma);
  const PE = 0.38;                            // a bota fica PE abaixo da origem do robô: assim pisa na passarela e nas ilhas
  const TOPO_PLAT = 0.5 + PE;                      // altura do convés (em cima das letras) em relação ao centro da nave
  const INCLINA_NAVE = 0.42;                  // parada no alto, a nave inclina o convés para a câmera (dá para ler o logo)

  // feixe de luz que "puxa" o robô para o logo
  const feixe = new Mesh(new CylinderGeometry(0.55, 0.9, 1, 24, 1, true),
    new MeshBasicMaterial({ color: COR.rosaClaro, transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false, side: DoubleSide }));
  cena.add(feixe);

  /* ---------- o robô (personagem original da marca) ---------- */
  const bot = new Group();
  const branco = new MeshStandardMaterial({ color: COR.off, roughness: 0.3, metalness: 0.05, emissive: COR.off, emissiveIntensity: 0.16 });
  const rosaMat = new MeshStandardMaterial({ color: COR.rosa, roughness: 0.35, emissive: COR.rosa, emissiveIntensity: 0.25 });
  const vidro = new MeshStandardMaterial({ color: 0x180f12, roughness: 0.42, metalness: 0.1 });
  const olhoMat = new MeshBasicMaterial({ color: 0xff6fb0, toneMapped: false });
  const corpoBot = new Group(); bot.add(corpoBot);           // tudo que "pula" e inclina
  const tronco = new Mesh(new CapsuleGeometry(0.4, 0.32, 6, 16), branco); tronco.position.y = 0.78; corpoBot.add(tronco);
  const cinto = new Mesh(new TorusGeometry(0.41, 0.06, 8, 24), rosaMat); cinto.rotation.x = Math.PI / 2; cinto.position.y = 0.62; corpoBot.add(cinto);
  const peito = new Mesh(new CircleGeometry(0.11, 20), new MeshBasicMaterial({ color: COR.amarelo, toneMapped: false }));
  peito.position.set(0, 0.88, 0.405); corpoBot.add(peito);
  const cabeca = new Group(); cabeca.position.y = 1.52; corpoBot.add(cabeca);
  const cranio = new Mesh(new SphereGeometry(0.56, 28, 20), branco); cranio.scale.set(1.18, 0.92, 1); cabeca.add(cranio);
  const visor = new Mesh(new SphereGeometry(0.5, 28, 20), vidro); visor.scale.set(1.08, 0.72, 0.62); visor.position.z = 0.33; cabeca.add(visor);
  // coração (forma reaproveitada na antena, nas mãos e nos pés)
  const formaCoracao = new Shape();
  formaCoracao.moveTo(0, -0.5);
  formaCoracao.bezierCurveTo(-0.12, -0.36, -0.52, -0.12, -0.5, 0.16);
  formaCoracao.bezierCurveTo(-0.48, 0.46, -0.12, 0.52, 0, 0.26);
  formaCoracao.bezierCurveTo(0.12, 0.52, 0.48, 0.46, 0.5, 0.16);
  formaCoracao.bezierCurveTo(0.52, -0.12, 0.12, -0.36, 0, -0.5);
  const geoCoracao = new ExtrudeGeometry(formaCoracao, { depth: 0.18, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.05, bevelSegments: 3, curveSegments: 14 });
  geoCoracao.center();
  const laserMat = new MeshBasicMaterial({ color: 0xff4fa3, toneMapped: false });
  const auraMat = new MeshBasicMaterial({ color: 0xff8cc6, transparent: true, opacity: 0.35, blending: AdditiveBlending, depthWrite: false, toneMapped: false });
  function coracaoLaser(tam) {
    const g = new Group();
    const nucleo = new Mesh(geoCoracao, laserMat); nucleo.scale.setScalar(tam); g.add(nucleo);
    const aura = new Mesh(geoCoracao, auraMat); aura.scale.set(tam * 1.35, tam * 1.35, tam * 0.6); g.add(aura);
    g.userData.aura = aura; return g;
  }

  // olhos de pixel em forma de coração
  const PIXELS = ["0110110", "1111111", "1111111", "0111110", "0011100", "0001000"];
  const px = 0.042, geoPixel = new PlaneGeometry(px * 0.8, px * 0.8), tmp3 = new Object3D();
  const nPix = PIXELS.join("").split("").filter((c) => c === "1").length;
  const olhos = [];
  for (const x of [-0.19, 0.19]) {
    const o = new InstancedMesh(geoPixel, olhoMat, nPix); let k = 0;
    PIXELS.forEach((linha, r) => [...linha].forEach((c, col) => {
      if (c !== "1") return;
      tmp3.position.set((col - 3) * px, (2.5 - r) * px, 0); tmp3.updateMatrix(); o.setMatrixAt(k++, tmp3.matrix);
    }));
    o.position.set(x, 0.03, 0.655); cabeca.add(o); olhos.push(o);
  }
  for (const x of [-0.66, 0.66]) {                         // "orelhas" rosa
    const f = new Mesh(new CylinderGeometry(0.16, 0.16, 0.12, 20), rosaMat); f.rotation.z = Math.PI / 2; f.position.x = x; cabeca.add(f);
  }
  const antena = new Mesh(new CylinderGeometry(0.025, 0.025, 0.42, 8), rosaMat); antena.position.set(0.18, 0.62, 0); antena.rotation.z = -0.25; cabeca.add(antena);
  const estrela = coracaoLaser(0.24);                       // ponta da antena: coração
  estrela.position.set(0.24, 0.88, 0); cabeca.add(estrela);
  function membro(comp, x, y, pe) {
    const pivo = new Group(); pivo.position.set(x, y, 0); pivo.userData.y0 = y;
    const m = new Mesh(new CapsuleGeometry(0.12, comp, 4, 10), branco); m.position.y = -comp / 2 - 0.05; pivo.add(m);
    const punho = new Mesh(new CylinderGeometry(0.13, 0.11, 0.08, 16), rosaMat); punho.position.y = -comp - 0.06; pivo.add(punho);
    const ponta = coracaoLaser(pe ? 0.34 : 0.27);             // mãos e pés: coração de laser rosa
    if (pe) { ponta.rotation.x = -Math.PI / 2; ponta.position.set(0, -comp - 0.16, 0.05); }
    else { ponta.position.y = -comp - 0.2; }
    pivo.add(ponta);
    corpoBot.add(pivo); return pivo;
  }
  const bracoE = membro(0.3, -0.5, 1.0), bracoD = membro(0.3, 0.5, 1.0);
  const pernaE = membro(0.2, -0.19, 0.42, true), pernaD = membro(0.2, 0.19, 0.42, true);
  const jatos = [];
  for (const p of [pernaE, pernaD]) {
    const j = new Mesh(new ConeGeometry(0.13, 0.6, 12, 1, true), new MeshBasicMaterial({ color: COR.amarelo, transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false }));
    j.rotation.x = Math.PI; j.position.y = -0.7; p.add(j); jatos.push(j);
  }
  const sombra = new Mesh(new CircleGeometry(0.62, 24), new MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.45, depthWrite: false }));
  sombra.rotation.x = -Math.PI / 2; cena.add(sombra);
  cena.add(bot);

  // anel de poeira na aterrissagem + faíscas
  const poeira = new Mesh(new RingGeometry(0.4, 0.62, 40), new MeshBasicMaterial({ color: COR.amarelo, transparent: true, opacity: 0, side: DoubleSide, depthWrite: false, blending: AdditiveBlending }));
  poeira.rotation.x = -Math.PI / 2; cena.add(poeira);
  const faiscas = [];
  for (let i = 0; i < 14; i++) {
    const f = new Mesh(new OctahedronGeometry(0.09), new MeshBasicMaterial({ color: i % 2 ? COR.amarelo : COR.rosaClaro, transparent: true, opacity: 0 }));
    cena.add(f); faiscas.push({ m: f, v: new Vector3() });
  }

  /* ---------- rolagem → profundidade ---------- */
  let alvoT = 0, t = 0;
  function lerRolagem() {
    const y = scrollY;
    let k = 0;
    while (k < secoes.length - 1 && secoes[k + 1].offsetTop <= y) k++;
    const a = secoes[k].offsetTop, b = k < secoes.length - 1 ? secoes[k + 1].offsetTop : a + innerHeight;
    alvoT = MathUtils.clamp(k + (y - a) / Math.max(1, b - a), 0, secoes.length - 1);
  }
  addEventListener("scroll", lerRolagem, { passive: true });

  /* ---------- mouse: olhar em volta + clicar nas telas ---------- */
  const mouse = new Vector2(), mira = new Vector2(), ray = new Raycaster();
  let sobre = -1;
  addEventListener("pointermove", (e) => {
    mouse.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  }, { passive: true });
  canvas.addEventListener("click", () => { if (sobre >= 0) entrar(sobre); });

  /* ---------- a queda ---------- */
  // estado: "livre" (segue a rolagem) · "queda" (animação) · "dentro" (painel aberto) · "volta"
  let estado = "livre", tq = 0, alvoQueda = null, origemQueda = new Vector3(), estQueda = -1, tremor = 0, tAterr = -9;
  function entrar(i) {
    if (estado !== "livre") return;
    estQueda = i; alvoQueda = dadosEst[i].pouso; tq = 0; estado = "queda";
    origemQueda.copy(bot.position);
    raiz.classList.add("em-queda");
  }
  aoFecharPainel = () => {
    raiz.classList.remove("em-queda");
    if (estado === "dentro") { estado = "volta"; tq = 0; origemQueda.copy(bot.position); }
  };

  /* ---------- tamanho ---------- */
  let deslocAtual = -1, largo = innerWidth > innerHeight * 1.15 && innerWidth > 900;
  // a barra de endereço do celular muda a altura o tempo todo ao rolar:
  // só refaz o 3D quando a largura muda ou a altura muda muito (girar o aparelho)
  let ultW = 0, ultH = 0;
  function redimensionar(forcar) {
    const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight;
    if (forcar !== true && w === ultW && Math.abs(h - ultH) < 160) { lerRolagem(); return; }
    ultW = w; ultH = h;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.fov = w < h ? 68 : 55;
    camera.updateProjectionMatrix();
    largo = innerWidth > innerHeight * 1.15 && innerWidth > 900; deslocAtual = -1;
    lerRolagem();
  }
  addEventListener("resize", redimensionar);
  redimensionar();

  /* ---------- animação ---------- */
  const tmp = new Vector3(), casaQ = new Vector3(), alvoPlat = new Vector3(), camAlvo = new Vector3(), olharAlvo = new Vector3(), olhar = new Vector3(0, 1.5, -5);
  const o3 = new Object3D();
  let mediaDt = 0.016, ultimaTroca = 0; const tInicio = performance.now() / 1000;
  let ultimo = performance.now(), parado = 0, fase = 0, velT = 0, rodando = true, pausado = false, piscar = 3;
  const ease = (x) => 1 - Math.pow(1 - x, 3);

  function posicaoLivre(tt) {
    // depois da chegada, o robô está sempre na passarela e anda para dentro do cenário
    return { x: 0, y: 0, z: Math.min(0, -tt * GAP) };
  }

  // chegada: a nave vem voando com o robô em cima, para sobre a passarela e ele salta
  const PONTO_SALTO = new Vector3(0, 2.7, -0.3);
  const rotaChegada = [new Vector3(-34, 17, -50), new Vector3(18, 10, -22), new Vector3(-4, 3.4, -2), PONTO_SALTO];
  const naRota = (u, alvo) => {                     // curva de Bézier cúbica
    const [a, b, c, d] = rotaChegada, v = 1 - u;
    return alvo.set(0, 0, 0).addScaledVector(a, v * v * v).addScaledVector(b, 3 * v * v * u)
      .addScaledVector(c, 3 * v * u * u).addScaledVector(d, u * u * u);
  };
  const ORIGEM = new Vector3();
  function aterrissar(pos, tempo) {
    tremor = 0.35; tAterr = tempo;
    poeira.position.set(pos.x, -0.4, pos.z); poeira.scale.setScalar(1); poeira.material.opacity = 0.9;
    faiscas.forEach((f) => {
      f.m.position.set(pos.x, 0.2, pos.z);
      f.v.set((Math.random() - 0.5) * 7, 3 + Math.random() * 4, (Math.random() - 0.5) * 7);
      f.m.material.opacity = 1;
    });
  }

  function quadro(agora) {
    if (!rodando) return;
    requestAnimationFrame(quadro);
    if (document.hidden) { ultimo = agora; return; }
    const dt = Math.min(0.05, (agora - ultimo) / 1000); ultimo = agora;
    const tempo = agora / 1000;
    // computador lento: baixa a resolução do 3D uma vez (o clique e a rolagem continuam leves)
    mediaDt = mediaDt * 0.95 + dt * 0.05;
    if (tempo - tInicio > 2.5 && tempo - ultimaTroca > 2.5 && mediaDt > 0.024 && degrau < degraus.length - 1) {
      degrau++; ultimaTroca = tempo;
      renderer.setPixelRatio(Math.min(devicePixelRatio, degraus[degrau])); redimensionar(true);
    }

    // o robô persegue a rolagem com aceleração e velocidade máxima de corrida
    const falta = alvoT - t, dist = Math.abs(falta);
    const vMax = Math.min(VMAX, Math.sqrt(2 * FREIO * dist));  // freia antes de chegar
    const vAlvo = Math.sign(falta) * vMax;
    velT += MathUtils.clamp(vAlvo - velT, -ACEL * dt, ACEL * dt);
    if (dist < 0.002 && Math.abs(velT) < 0.02) { velT = 0; t = alvoT; } else t += velT * dt;
    const vel = velT;                                         // "estações por segundo"
    const rapidez = Math.abs(vel) * GAP;                      // metros por segundo
    const correndo = MathUtils.smoothstep(rapidez, 0.15, 2.2);
    parado = rapidez > 0.15 ? 0 : parado + dt;

    // HUD
    if (medidor) medidor.textContent = String(Math.round(t * GAP)).padStart(3, "0");
    pontosHud.forEach((p, i) => p.classList.toggle("ativo", Math.abs(t - (i + 1)) < 0.5));

    // ---- robô ----
    const corrida = MathUtils.smoothstep(rapidez, 5, 10);
    const passada = 0.55 + corrida * 0.45;                    // metros por passo
    fase += Math.min(rapidez * dt / passada * Math.PI, dt * 20);
    let alvoRot = Math.PI;                                    // costas para a câmera (andando para dentro)
    let pulo = 0, bracoAlto = 0, noChao = false;

    let inclinaAlvo = 0, rolagemNave = 0;
    if (estado === "chegada") {
      tq += dt;
      if (alvoT > 0.25 && tq < 2.0) tq = 2.0;                 // rolou logo de cara: pula direto para o salto
      bot.rotation.x = 0; bot.rotation.z = 0;
      if (tq < 2.25) {
        // 1) voando na nave (inclina nas curvas), 2) freia e paira sobre a passarela
        const u = ease(Math.min(1, tq / 2.0));
        naRota(u, tmp);
        const vx = tmp.x - plataforma.position.x;
        plataforma.position.copy(tmp);
        plataforma.position.y += tq > 2.0 ? Math.sin((tq - 2.0) * 9) * 0.05 : 0;
        rolagemNave = MathUtils.clamp(-vx * 1.6, -0.5, 0.5);
        inclinaAlvo = 0.12 * (1 - u);
        plataforma.updateMatrixWorld();
        bot.position.copy(plataforma.localToWorld(tmp.set(0, TOPO_PLAT, 0.15)));
        bot.rotation.z = plataforma.rotation.z * 0.8;
        bracoAlto = 0.45; alvoRot = 0;
        chamas.forEach((c) => (c.material.opacity = 0.35 + Math.random() * 0.3));
      } else if (tq < 2.85) {
        // 3) salta da nave e cai na passarela
        const u = (tq - 2.25) / 0.6;
        const topo = PONTO_SALTO.y + TOPO_PLAT;
        bot.position.set(0, topo * (1 - u * u) + Math.sin(u * Math.PI) * 0.9, MathUtils.lerp(PONTO_SALTO.z + 0.15, 0, u));
        bracoAlto = 1; alvoRot = 0;
        jatos.forEach((j) => (j.material.opacity = 0.5 + Math.random() * 0.3));
        plataforma.position.lerp(casaPlataforma, Math.min(1, dt * 1.6));
      } else {
        // 4) pousou: amassa, poeira, e a nave sobe para o lugar dela
        if (bot.position.y !== 0) { bot.position.copy(ORIGEM); aterrissar(ORIGEM, tempo); }
        jatos.forEach((j) => (j.material.opacity = 0));
        noChao = true; alvoRot = 0;
        if (tq > 3.4) { estado = "livre"; t = alvoT; velT = 0; parado = 1.2; }
      }
    } else if (estado === "livre") {
      const p = posicaoLivre(t);
      bot.position.x += (p.x - bot.position.x) * Math.min(1, dt * 6);
      bot.position.z = p.z;
      bot.position.y = p.y;
      noChao = bot.position.y < 0.01;
      if (parado > 1.1) alvoRot = 0;                           // parou: vira e acena para você
      if (vel < -0.05) alvoRot = 0;                            // voltando: vem de frente
    } else if (estado === "queda") {
      tq += dt;
      const topo = alvoQueda.y + 9.2;
      const casa = casaQ.set(alvoQueda.x, topo, alvoQueda.z - 0.4);
      // 1) o logo desce do céu até ficar sobre o ponto de pouso
      const u1 = ease(Math.min(1, tq / 0.75));
      plataforma.position.lerpVectors(plataforma.position, casa, Math.min(1, dt * 7 + u1 * 0.15));
      // 2) feixe puxa o robô até o topo do logo
      if (tq < 0.95) {
        const u = ease(MathUtils.clamp((tq - 0.2) / 0.75, 0, 1));
        bot.position.lerpVectors(origemQueda, tmp.set(casa.x, casa.y + TOPO_PLAT, casa.z), u);
        bot.position.y += Math.sin(u * Math.PI) * 1.2;
        feixe.material.opacity = Math.sin(MathUtils.clamp(tq / 0.95, 0, 1) * Math.PI) * 0.55;
        bracoAlto = 1; alvoRot = 0;
      } else if (tq < 1.35) {
        // 3) em cima do logo: olha para baixo, dá um pulinho
        feixe.material.opacity = 0;
        bot.position.set(casa.x, casa.y + TOPO_PLAT + Math.abs(Math.sin((tq - 0.95) * 7.8)) * 0.35, casa.z);
        alvoRot = 0;
      } else if (tq < 2.05) {
        // 4) cai! (gravidade, braços para cima, jatos acesos)
        const u = (tq - 1.35) / 0.7;
        bot.position.x = casa.x;
        bot.position.z = MathUtils.lerp(casa.z, alvoQueda.z, u);
        bot.position.y = (casa.y + TOPO_PLAT) * (1 - u * u);
        bracoAlto = 1; alvoRot = 0;
        jatos.forEach((j) => (j.material.opacity = 0.5 + Math.random() * 0.3));
      } else {
        // 5) pousou: amassa, poeira, faíscas, tremor
        if (bot.position.y !== 0) { bot.position.copy(alvoQueda); aterrissar(alvoQueda, tempo); }
        jatos.forEach((j) => (j.material.opacity = 0));
        alvoRot = 0;
        if (tq > 2.55) { estado = "dentro"; abrirPainel(estQueda); }
      }
    } else if (estado === "dentro") {
      alvoRot = 0; pulo = Math.abs(Math.sin(tempo * 3)) * 0.06;
    } else if (estado === "volta") {
      // pula de volta para a estrada e o logo volta para o começo
      tq += dt;
      const u = ease(Math.min(1, tq / 0.8));
      const p = posicaoLivre(alvoT);
      bot.position.x = MathUtils.lerp(origemQueda.x, p.x, u);
      bot.position.z = MathUtils.lerp(origemQueda.z, p.z, u);
      bot.position.y = MathUtils.lerp(origemQueda.y, p.y, u) + Math.sin(u * Math.PI) * 1.6;
      bracoAlto = 1;
      if (tq > 0.8) { estado = "livre"; t = alvoT; velT = 0; }
    }
    if (estado !== "queda" && !(estado === "chegada" && tq < 2.85)) {
      // parada no alto, a nave mostra o logo; ao rolar, sobe para o céu e sai do caminho da câmera
      const sobe = MathUtils.smoothstep(estado === "livre" ? t : alvoT, 0.14, 0.6);
      alvoPlat.set(casaPlataforma.x, casaPlataforma.y + sobe * 11, casaPlataforma.z - sobe * 6);
      plataforma.position.lerp(alvoPlat, Math.min(1, dt * (estado === "livre" ? 6 : 2.2)));
      inclinaAlvo = INCLINA_NAVE * (1 - sobe);
    }
    if (estado !== "chegada") chamas.forEach((c) => (c.material.opacity = 0.15 + Math.random() * 0.15));
    plataforma.rotation.x += (inclinaAlvo - plataforma.rotation.x) * Math.min(1, dt * 4);
    plataforma.rotation.z += (rolagemNave - plataforma.rotation.z) * Math.min(1, dt * 5);
    chamas.forEach((c) => (c.scale.y = 0.85 + Math.random() * 0.3));
    plataforma.position.y += Math.sin(tempo * 1.4) * 0.004;
    plataforma.children.forEach((c) => { if (c.userData.gira) c.rotation.y += dt * 2; });
    feixe.position.set(plataforma.position.x, (plataforma.position.y + 0) / 2 - 0.4, plataforma.position.z);
    feixe.scale.set(1, Math.max(0.1, plataforma.position.y + 0.4), 1);

    // virar, pular, membros
    let dr = alvoRot - bot.rotation.y; dr = Math.atan2(Math.sin(dr), Math.cos(dr));
    bot.rotation.y += dr * Math.min(1, dt * 7);
    // ciclo de caminhada: perna que vai à frente sobe o joelho, braço oposto balança,
    // o corpo sobe quando as pernas se cruzam e ginga de um lado para o outro
    const amp = noChao ? correndo : 0;
    const sn = Math.sin(fase), cs = Math.cos(fase);
    const abre = (0.6 + corrida * 0.35) * amp;
    pernaE.rotation.x = -sn * abre; pernaD.rotation.x = sn * abre;
    pernaE.position.y = pernaE.userData.y0 + Math.max(0, cs) * (0.12 + corrida * 0.1) * amp;
    pernaD.position.y = pernaD.userData.y0 + Math.max(0, -cs) * (0.12 + corrida * 0.1) * amp;
    const respira = estado === "livre" && !amp ? Math.sin(tempo * 2.2) * 0.015 : 0;
    corpoBot.position.y = -PE + pulo + respira + Math.abs(cs) * (0.06 + corrida * 0.14) * amp;
    corpoBot.rotation.z = sn * (0.09 - corrida * 0.04) * amp;
    corpoBot.rotation.y = sn * 0.1 * amp;
    corpoBot.rotation.x = (0.08 + corrida * 0.2) * amp;           // inclina para frente ao andar
    cabeca.rotation.z = -corpoBot.rotation.z * 0.6;                // a cabeça compensa a ginga
    const aceno = estado === "livre" && parado > 1.4 ? Math.sin(tempo * 9) * 0.5 : 0;
    const balancoB = sn * (0.75 + corrida * 0.5) * amp;
    bracoE.rotation.x = MathUtils.lerp(balancoB - corrida * 0.3 * amp, Math.PI * 0.92, bracoAlto);
    bracoD.rotation.x = MathUtils.lerp(-balancoB - corrida * 0.3 * amp, Math.PI * 0.92, bracoAlto);
    bracoD.rotation.z = aceno ? 2.6 + aceno : MathUtils.lerp(0.12 * amp + corrida * 0.2, 0.35, bracoAlto);
    bracoE.rotation.z = MathUtils.lerp(-0.12 * amp - corrida * 0.2, -0.35, bracoAlto);
    cabeca.rotation.y = estado === "livre" && parado > 1.1 ? mira.x * 0.5 : 0;
    cabeca.rotation.x = estado === "queda" && tq > 0.95 && tq < 1.35 ? 0.45 : -mira.y * 0.2;
    piscar -= dt;
    const fechado = piscar < 0.12;
    olhos.forEach((o) => (o.scale.y = fechado ? 0.15 : 1));
    if (piscar < 0) piscar = 2 + Math.random() * 3;
    // amassar na aterrissagem
    const amassa = tempo - tAterr < 0.3 ? Math.sin((tempo - tAterr) / 0.3 * Math.PI) * 0.3 : 0;
    bot.scale.set(1 + amassa, 1 - amassa, 1 + amassa);
    // sombra: diminui com a altura
    const chao = estado === "queda" || estado === "dentro" || estado === "volta" ? (alvoQueda ? alvoQueda.y : 0) : 0;
    sombra.visible = !(estado === "chegada" && tq < 2.25);
    sombra.position.set(bot.position.x, -0.39, bot.position.z);
    const alt = Math.max(0, bot.position.y - chao);
    sombra.scale.setScalar(Math.max(0.25, 1 - alt * 0.08));
    sombra.material.opacity = Math.max(0.08, 0.45 - alt * 0.04);
    luzBot.position.set(bot.position.x, bot.position.y + 2, bot.position.z + 1.5);
    estrela.rotation.y += dt * 3;
    auraMat.opacity = 0.28 + 0.14 * Math.sin(performance.now() * 0.006);   // laser pulsando

    // poeira e faíscas
    if (poeira.material.opacity > 0) { poeira.scale.multiplyScalar(1 + dt * 5); poeira.material.opacity = Math.max(0, poeira.material.opacity - dt * 1.6); }
    faiscas.forEach((f) => {
      if (f.m.material.opacity <= 0) return;
      f.v.y -= 14 * dt; f.m.position.addScaledVector(f.v, dt); f.m.rotation.y += dt * 8;
      f.m.material.opacity = Math.max(0, f.m.material.opacity - dt * 1.3);
    });

    // cenário vivo
    arcos.forEach((a, k) => { a.rotation.z = Math.sin(tempo * 0.4 + k) * 0.06; });
    dadosEst.forEach((d, i) => {
      d.tela.position.y = (retrato ? 4.2 : 3.1) + Math.sin(tempo * 1.2 + i) * 0.12;
      const alvoS = (sobre === i ? 1.05 : 1) * (retrato ? 0.62 : 1);
      d.tela.scale.setScalar(d.tela.scale.x + (alvoS - d.tela.scale.x) * Math.min(1, dt * 8));
      d.aura.material.opacity = 0.18 + (sobre === i ? 0.22 : 0) + Math.sin(tempo * 2 + i) * 0.05;
    });
    portalFim.rotation.z += dt * 0.5;
    for (let i = 0; i < cubos.count; i++) {
      const c = dadosCubos[i];
      o3.position.set(c.x, c.y + Math.sin(tempo * c.v + c.r) * 0.6, c.z);
      o3.rotation.set(tempo * c.v * 0.5 + c.r, tempo * c.v + c.r, 0);
      o3.scale.setScalar(c.s); o3.updateMatrix(); cubos.setMatrixAt(i, o3.matrix);
    }
    cubos.instanceMatrix.needsUpdate = true;

    // ---- câmera ----
    mira.lerp(mouse, Math.min(1, dt * 3));
    if (estado === "queda" || estado === "dentro") {
      const a = alvoQueda, lado = Math.sign(a.x) || 1;
      camAlvo.set(a.x - lado * 3.2 + mira.x * 0.6, a.y + 4.6 + mira.y * 0.4, a.z + 11.5);
      olharAlvo.set(a.x, (estado === "queda" && tq < 1.35) ? a.y + 7.2 : a.y + 3.2, a.z - 0.6);
    } else {
      const b = estado === "chegada" ? ORIGEM : bot.position;
      const inicio = estado === "chegada" ? 1 : MathUtils.clamp(1 - t / 0.5, 0, 1);   // no começo, mostra a nave e o robô
      camAlvo.set(b.x * 0.5 + mira.x * 1.1, 3.1 + inicio * 6.2 + mira.y * 0.5, b.z + 8.6 + inicio * 4.4);
      // celular em pé: o título ocupa a metade de baixo, então a abertura olha mais para baixo (nave e robô sobem na tela)
      olharAlvo.set(b.x * 0.7 + mira.x * 0.6, 1.3 + inicio * (camera.aspect < 1 ? -2.6 : 2.2), b.z - 5 * (1 - inicio) - inicio * 2.5);
    }
    camera.position.lerp(camAlvo, Math.min(1, dt * (estado === "livre" || estado === "chegada" ? 5 : 2.6)));
    olhar.lerp(olharAlvo, Math.min(1, dt * 4));
    if (tremor > 0) {
      tremor = Math.max(0, tremor - dt);
      camera.position.x += (Math.random() - 0.5) * tremor * 0.8;
      camera.position.y += (Math.random() - 0.5) * tremor * 0.8;
    }
    camera.lookAt(olhar);
    // abertura: em tela larga, empurra o logo para a direita (o título fica à esquerda)
    const desloc = largo && (estado === "livre" || estado === "chegada") ? (estado === "chegada" ? 1 : MathUtils.clamp(1 - t / 0.6, 0, 1)) * 0.2 : 0;
    if (Math.abs(desloc - deslocAtual) > 0.001) {
      deslocAtual = desloc;
      if (desloc) camera.setViewOffset(innerWidth, innerHeight, -innerWidth * desloc, 0, innerWidth, innerHeight);
      else camera.clearViewOffset();
    }

    // ---- mouse sobre as telas ----
    if (estado === "livre") {
      ray.setFromCamera(mouse, camera);
      const hit = ray.intersectObjects(telas, false)[0];
      const novo = hit && hit.distance < 40 ? hit.object.userData.estacao : -1;
      if (novo !== sobre) { sobre = novo; canvas.style.cursor = sobre >= 0 ? "pointer" : ""; }
    } else if (sobre !== -1) { sobre = -1; canvas.style.cursor = ""; }

    if (estado === "dentro" && tq > 3.2) return;          // painel aberto: economiza bateria
    if (estado === "dentro") tq += dt;
    renderer.render(cena, camera);
  }
  lerRolagem(); t = alvoT;
  if (t < 0.25) { estado = "chegada"; tq = 0; naRota(0, plataforma.position); }   // abriu no topo: a nave chega voando
  camera.position.set(0, 9.3, 13);
  requestAnimationFrame(quadro);

  return {
    entrar,
    pausar(on) {
      if (on === pausado) return;
      pausado = on; rodando = !on;
      if (!on) { ultimo = performance.now(); requestAnimationFrame(quadro); }
    }
  };
}
