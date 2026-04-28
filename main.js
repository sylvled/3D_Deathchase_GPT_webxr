import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160/build/three.module.js';
import { VRButton } from 'https://cdn.jsdelivr.net/npm/three@0.160/examples/jsm/webxr/VRButton.js';

let scene, camera, renderer, player;
let clock = new THREE.Clock();

let speed = 0.05;
let distance = 0;
let bestScore = localStorage.getItem("bestScore") || 0;

let isGameOver = false;
let trees = [];
let treeMesh, dummy = new THREE.Object3D();

const WORLD_WIDTH = 10;
let CORRIDOR_WIDTH = 3;

let hud, vignette;
let ghostData = [];
let ghostMesh;

// INIT
init();
animate();

function init() {
  scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0x000000, 5, 50);

  camera = new THREE.PerspectiveCamera(70, innerWidth/innerHeight, 0.1, 200);

  renderer = new THREE.WebGLRenderer({ antialias:false });
  renderer.setSize(innerWidth, innerHeight);
  renderer.xr.enabled = true;

  document.body.appendChild(renderer.domElement);
  document.body.appendChild(VRButton.createButton(renderer));

  player = new THREE.Object3D();
  player.position.y = 1.7;
  scene.add(player);
  player.add(camera);

  scene.add(new THREE.HemisphereLight(0xffffff,0x222222));

  createGround();
  createTrees();
  createHUD();
  createVignette();
}

// GROUND
function createGround() {
  const geo = new THREE.PlaneGeometry(200,200,32,32);
  const mat = new THREE.MeshBasicMaterial({color:0x001a00});
  const ground = new THREE.Mesh(geo,mat);
  ground.rotation.x = -Math.PI/2;
  scene.add(ground);
}

// TREES
function createTrees() {
  const geo = new THREE.ConeGeometry(0.8,3,6);
  const mat = new THREE.MeshBasicMaterial({color:0x2ecc71});

  treeMesh = new THREE.InstancedMesh(geo,mat,1200);
  scene.add(treeMesh);
}

// HUD
function createHUD() {
  const canvas=document.createElement('canvas');
  canvas.width=512; canvas.height=256;
  const ctx=canvas.getContext('2d');

  const tex=new THREE.CanvasTexture(canvas);
  const mesh=new THREE.Mesh(
    new THREE.PlaneGeometry(1.5,0.7),
    new THREE.MeshBasicMaterial({map:tex,transparent:true})
  );

  mesh.position.set(0,-0.3,-1.5);
  camera.add(mesh);

  hud={ctx,tex};
}

// VIGNETTE
function createVignette() {
  vignette = new THREE.Mesh(
    new THREE.PlaneGeometry(2,2),
    new THREE.MeshBasicMaterial({color:0x000000,transparent:true,opacity:0})
  );
  vignette.position.z = -0.5;
  camera.add(vignette);
}

// GENERATION
function generateChunk(zStart) {
  let corridorCenter = Math.sin(distance * 0.03) * 3;

  for(let i=0;i<50;i++){
    let x,tries=0;

    do{
      x=(Math.random()-0.5)*WORLD_WIDTH;
      tries++;
    }while(Math.abs(x-corridorCenter)<CORRIDOR_WIDTH/2 && tries<10);

    trees.push({x, z:zStart-Math.random()*20});
  }
}

// WORLD
function updateWorld() {
  if(trees.length<900) generateChunk(player.position.z-60);

  let i=0;

  trees = trees.filter(t=>{
    t.z += speed;

    if(t.z > player.position.z+5) return false;

    dummy.position.set(t.x,1.5,t.z);
    dummy.updateMatrix();
    treeMesh.setMatrixAt(i++, dummy.matrix);

    if(!isGameOver){
      if(Math.abs(t.x-player.position.x)<0.5 && Math.abs(t.z-player.position.z)<0.6){
        triggerGameOver();
      }
    }

    return true;
  });

  treeMesh.count = i;
  treeMesh.instanceMatrix.needsUpdate = true;
}

// PLAYER
function updatePlayer() {
  if(isGameOver) return;

  const dir=new THREE.Vector3();
  camera.getWorldDirection(dir);

  player.position.x += dir.x * 0.08;
  player.position.x = THREE.MathUtils.clamp(player.position.x,-WORLD_WIDTH/2,WORLD_WIDTH/2);
}

// HUD
function updateHUD() {
  const {ctx,tex}=hud;

  ctx.clearRect(0,0,512,256);
  ctx.fillStyle="white";
  ctx.font="40px Arial";

  ctx.fillText("Score: "+Math.floor(distance),20,60);
  ctx.fillText("Best: "+bestScore,20,110);

  if(isGameOver){
    ctx.fillText("GAME OVER",140,170);
  }

  tex.needsUpdate=true;
}

// FX
function updateFX() {
  vignette.material.opacity = Math.min(speed*0.7,0.6);
  camera.fov = 70 + speed * 40;
  camera.updateProjectionMatrix();
}

// GAME OVER
function triggerGameOver() {
  isGameOver = true;
  speed = 0;

  if(distance > bestScore){
    bestScore = Math.floor(distance);
    localStorage.setItem("bestScore", bestScore);
  }

  spawnGhost();
}

// GHOST
function spawnGhost() {
  if (ghostData.length < 10) return;

  const geo = new THREE.SphereGeometry(0.2);
  const mat = new THREE.MeshBasicMaterial({ color: 0xffffff });

  ghostMesh = new THREE.Mesh(geo, mat);
  scene.add(ghostMesh);
}

function recordGhost() {
  ghostData.push({
    x: player.position.x,
    z: player.position.z
  });
}

function updateGhost() {
  if (!ghostMesh) return;

  let index = Math.floor(distance);
  if (ghostData[index]) {
    ghostMesh.position.set(ghostData[index].x,1.7,ghostData[index].z);
  }
}

// RESET
function resetGame() {
  speed=0.05;
  distance=0;
  trees=[];
  isGameOver=false;
  ghostData=[];
}

// LOOP
function animate() {
  renderer.setAnimationLoop(()=>{
    const dt=clock.getDelta();

    if(!isGameOver){
      speed += dt*0.002;
      distance += speed;
      recordGhost();
    } else {
      if (distance > 0 && distance < 1) resetGame();
    }

    updatePlayer();
    updateWorld();
    updateHUD();
    updateFX();
    updateGhost();

    renderer.render(scene,camera);
  });
}