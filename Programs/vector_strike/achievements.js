// Achievements: sorted from introductory milestones to elite single-run feats.
// Custom Forge runs intentionally cannot unlock rewards, matching the Hangar payout rules.
export const ACHIEVEMENTS = Object.freeze([
  { id:"first-flight", tier:"01 · ROOKIE", name:"First Flight", description:"Finish an official run with at least 1 point.", reward:20, test:(s)=>s.score>=1 },
  { id:"first-blood", tier:"02 · ROOKIE", name:"First Blood", description:"Destroy 10 hostiles in one official run.", reward:30, test:(s)=>s.kills>=10 },
  { id:"shard-scout", tier:"03 · ROOKIE", name:"Shard Scout", description:"Collect 20 score shards in one official run.", reward:35, test:(s)=>(s.shards||0)>=20 },
  { id:"cache-404", tier:"04 · BRONZE", name:"Cache 404", description:"Earn exactly 404 total Hangar points from one official round before this achievement’s own reward.", reward:404, test:(_s, context)=>context.roundPointsBeforeCache===404 },
  { id:"wave-five", tier:"05 · BRONZE", name:"Five-Wave Signal", description:"Reach wave 5 in one official run.", reward:50, test:(s)=>s.wave>=5 },
  { id:"combo-ten", tier:"06 · BRONZE", name:"Chain Reaction", description:"Build a 10-kill maximum combo in one official run.", reward:60, test:(s)=>s.maxCombo>=10 },
  { id:"marksman", tier:"07 · SILVER", name:"Marksman", description:"Land at least 50 hits with 50% accuracy or better (minimum 100 shots).", reward:80, test:(s)=>s.shots>=100&&s.hits>=50&&s.hits/s.shots>=.5 },
  { id:"shard-harvest", tier:"08 · SILVER", name:"Shard Harvest", description:"Collect 100 score shards in one official run.", reward:100, test:(s)=>(s.shards||0)>=100 },
  { id:"centurion", tier:"09 · GOLD", name:"Centurion", description:"Destroy 100 hostiles in one official run.", reward:125, test:(s)=>s.kills>=100 },
  { id:"combo-forty", tier:"10 · GOLD", name:"Unbroken Chain", description:"Build a 40-kill maximum combo in one official run.", reward:175, test:(s)=>s.maxCombo>=40 },
  { id:"deep-sector", tier:"11 · ELITE", name:"Deep-Sector Pilot", description:"Reach wave 15 in one official run.", reward:250, test:(s)=>s.wave>=15 },
  { id:"apex-run", tier:"12 · APEX", name:"Apex Run", description:"Score 25,000, destroy 150 hostiles, and reach wave 25 in one official run.", reward:300, test:(s)=>s.score>=25000&&s.kills>=150&&s.wave>=25 },
]);

export function eligibleAchievements(stats, unlockedIds = [], context = {}) {
  if (!stats || stats.mode === "custom") return [];
  const unlocked = new Set(Array.isArray(unlockedIds) ? unlockedIds : []);
  return ACHIEVEMENTS.filter((achievement) => !unlocked.has(achievement.id) && achievement.test(stats, context));
}
