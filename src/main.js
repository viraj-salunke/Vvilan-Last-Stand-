import { GameApp } from './game/GameApp.js';

const canvas = document.getElementById('game-canvas');
const app = new GameApp(canvas);
app.start();
