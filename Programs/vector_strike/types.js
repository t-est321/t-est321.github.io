// Plain JavaScript runtime constants and JSDoc typedefs for Vector Strike.
/** @typedef {"menu"|"playing"|"paused"|"upgrade"|"gameover"} GameStatus */
/** @typedef {"survival"|"blitz"|"relay"|"swarm"|"blackout"|"precision"|"storm"|"hunted"|"overdrive"|"custom"} GameMode */
/** @typedef {"chaser"|"darter"|"wasp"|"shooter"|"orbiter"|"splitter"|"mini"|"bomber"|"mender"|"tank"|"sniper"|"hunter"|"boss"|"obelisk"|"hydra"|"eclipse"|"chronarch"} EnemyKind */
export const GAME_STATUS = Object.freeze({ MENU: "menu", PLAYING: "playing", PAUSED: "paused", UPGRADE: "upgrade", GAMEOVER: "gameover" });
export const EDITOR_ENEMY_IDS = Object.freeze(["chaser", "darter", "wasp", "shooter", "orbiter", "splitter", "bomber", "mender", "tank", "sniper"]);
export const BOSS_IDS = Object.freeze(["boss", "obelisk", "hydra", "eclipse", "chronarch"]);
