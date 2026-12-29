import { chromium } from 'playwright';
import { mkdir, readFile, writeFile, copyFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import path from 'node:path';

const OUT='portfolio-media', CAP=OUT+'/captures', SCENE=OUT+'/scenes';
await mkdir(CAP,{recursive:true}); await mkdir(SCENE,{recursive:true});
// Keep the actual installation lifecycle, but let the page's mock API requests
// bypass the service worker so the demo never talks to production Supabase.
const workerFile='dist/sw.js';
const worker=await readFile(workerFile,'utf8');
const foreignBlock='if (url.origin !== location.origin) {\n    event.respondWith(fetch(req).catch(() => caches.match(req)));\n    return;\n  }';
if(!worker.includes(foreignBlock))throw new Error('Unexpected service worker cross-origin handler');
await writeFile(workerFile,worker.replace(foreignBlock,'if (url.origin !== location.origin) return;'));
const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
const context=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:2,locale:'fr-FR',timezoneId:'Africa/Lubumbashi',isMobile:true,hasTouch:true,serviceWorkers:'allow'});
const now=new Date(), start=new Date(now);start.setDate(start.getDate()-7);
const date=new Intl.DateTimeFormat('sv-SE',{timeZone:'Africa/Lubumbashi'}).format(now);
const state={startedAt:start.toISOString(),progress:Object.fromEntries(Array.from({length:7},(_,i)=>[i+1,{done:true,doneAt:new Date(start.getTime()+i*86400000).toISOString(),batchSize:1}])),theme:'light',lang:'fr',completionCount:0,notes:[{id:'demo-1',dayRef:7,chapterRef:'Matthieu 7',title:'Mettre la Parole en pratique',content:'Prendre le temps de réfléchir à ce que je lis et de l’appliquer au quotidien.',createdAt:now.toISOString(),updatedAt:now.toISOString()}],memoryVerses:[{id:'demo-verse',date,ref:'Jean 13:34',text:'Aimez-vous les uns les autres.',addedAt:now.toISOString()}],reminders:{enabled:true,times:['08:00','20:00'],message:'N’oublie pas ta lecture du jour.'},highlights:{}};
await context.addInitScript(({state})=>{localStorage.setItem('mission31:state:v1',JSON.stringify(state));localStorage.setItem('mission31:registered:v1','1');window.__installSessionDismissed=true;},{state});
const headers={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'GET,POST,PATCH,OPTIONS','content-type':'application/json'};
await context.route('https://*.supabase.co/**',async route=>{
 const req=route.request(), u=new URL(req.url());
 if(req.method()==='OPTIONS')return route.fulfill({status:204,headers});
 if(u.pathname.includes('/rpc/mission31_get_stats'))return route.fulfill({status:200,headers,body:JSON.stringify([{total_users:0,installed_users:0,completed_missions:0,completion_rate:0}])});
 if(u.pathname.includes('/mission31_shares')&&req.method()==='GET')return route.fulfill({status:200,headers,body:JSON.stringify([
 {id:'demo-1',author_name:'Exemple · Lecteur A',message:'Une belle occasion de prendre du temps pour méditer et rester régulier dans ma lecture.',day_completed:7,created_at:now.toISOString()},
 {id:'demo-2',author_name:'Exemple · Lecteur B',message:'Je découvre chaque jour de nouveaux passages. Courage à tous dans la mission !',day_completed:5,created_at:now.toISOString()}
 ])});
 return route.fulfill({status:200,headers,body:'[]'});
});
const page=await context.newPage();
const base='http://127.0.0.1:4173/';
const pages=[
 ['01-accueil','home','Chaque jour, un pas de plus','Une lecture guidée et une progression visible.'],
 ['02-plan','planning','Un parcours en 31 jours','Un plan structuré pour suivre chaque étape.'],
 ['03-lecture','reading','La lecture du jour','Retrouve les chapitres et le temps de lecture.'],
 ['04-bible','bible?day=8&i=0','Lire directement dans l’application','Un lecteur intégré, conçu pour la concentration.'],
 ['05-notes','notes','Garder ses réflexions','Prends des notes pendant la lecture.'],
 ['06-versets','memory','Mémoriser la Parole','Planifie les versets que tu souhaites retenir.'],
 ['07-statistiques','stats','Suivre sa progression','Les chiffres et les séries au même endroit.'],
 ['08-badges','rewards','Célébrer chaque étape','Des récompenses au fil de la mission.'],
 ['09-groupe','communaute','Avancer ensemble','Un espace public de témoignages modérés.'],
 ['10-rappels','reminders','Garder son rythme','Configure tes heures de rappel.'],
 ['11-parametres','settings','Une expérience personnalisée','Langue, apparence et sauvegarde.'],
 ['12-aide','help','Tout à portée de main','Les raccourcis et l’aide.'],
 ['13-guide','how','Comprendre la mission','Le guide pour commencer et progresser.'],
 ['14-validation','accelerated','Valider les lectures','Confirme les jours effectivement lus.'],
 ['15-partage','share','Partager sa progression','Une carte à partager avec ses proches.'],
 ['16-hors-ligne','offline','Disponible hors connexion','Retrouve les contenus déjà mis en cache.'],
 ['17-fin','completion','Mission accomplie','Terminer un parcours et en commencer un autre.'],
 ['18-bienvenue','welcome','Mission 31','Le Nouveau Testament en 31 jours.'],
 ['19-admin-connexion','admi','Administration','Écran de connexion uniquement.']
];
await page.goto(base,{waitUntil:'load'});
await page.waitForFunction(async()=>Boolean(navigator.serviceWorker.controller)&&(await caches.keys()).some(k=>k.startsWith('mission31-')),null,{timeout:60000});
// The app reloads when the worker takes control; wait for that reload too.
await page.waitForTimeout(2200);
await page.waitForLoadState('networkidle');
async function readyForCapture(){
 await page.locator('#app .shell').waitFor({state:'visible',timeout:30000});
 await page.locator('#install-progress, .install-progress').waitFor({state:'detached',timeout:30000});
 await page.evaluate(()=>document.fonts.ready);
 await page.waitForTimeout(250);
 if(await page.locator('#install-progress, .install-progress').count())throw Error('Installation overlay appeared again');
}
await readyForCapture();
for(const [file,route] of pages){
 await page.goto(base+'#/'+route,{waitUntil:'domcontentloaded'});
 await page.locator('#app .shell').waitFor({timeout:15000});
 if(route.startsWith('bible'))await page.locator('.bible-reader__text').waitFor({timeout:15000});
 if(route==='communaute')await page.locator('.community-message').first().waitFor({timeout:15000});
 await page.evaluate(()=>document.fonts.ready);
 await page.waitForTimeout(350);
 await page.evaluate(()=>scrollTo(0,0));
 await readyForCapture();
 await page.screenshot({path:CAP+'/'+file+'.png',animations:'disabled'});
 if(['planning','communaute','settings','notes','memory','how','help','stats','rewards','reading'].includes(route)){
   await readyForCapture();
   await page.screenshot({path:CAP+'/'+file+'-complet.png',fullPage:true,animations:'disabled'});
 }
}
await page.goto(base+'#/home');await page.waitForTimeout(350);await page.evaluate(()=>document.documentElement.setAttribute('data-theme','dark'));await readyForCapture();await page.screenshot({path:CAP+'/20-accueil-sombre.png',animations:'disabled'});
// For the group, capture the feed separately without losing the composer screenshot.
await page.goto(base+'#/communaute');await page.locator('.community-message').first().waitFor();await page.evaluate(()=>document.documentElement.setAttribute('data-theme','light'));await page.locator('.community-feed').evaluate(el=>el.scrollIntoView({block:'start'}));await page.waitForTimeout(200);await readyForCapture();await page.screenshot({path:CAP+'/21-groupe-messages.png',animations:'disabled'});
await copyFile('dist/icons/icon-512.png',OUT+'/logo.png');
await copyFile('dist/icons/book-cross.svg',OUT+'/logo.svg');

const studio=await browser.newPage({viewport:{width:1280,height:720},deviceScaleFactor:1});
const htmlEscape=s=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
const chosen=[pages[17],pages[0],pages[1],pages[2],pages[3],pages[4],pages[5],pages[6],pages[7],pages[8],['21-groupe-messages','communaute','Des messages qui encouragent','Des témoignages approuvés et accessibles à tous.'],pages[9],pages[10],pages[14],pages[16]];
const logo=(await readFile(OUT+'/logo.png')).toString('base64');
for(const [index,[file,route,title,sub]] of chosen.entries()){
 const png=(await readFile(CAP+'/'+file+'.png')).toString('base64');
 await studio.setContent('<!doctype html><html lang="fr"><style>*{box-sizing:border-box}body{margin:0;background:#0b302e;color:#fff;font:24px Arial,sans-serif;overflow:hidden}.stage{width:1280px;height:720px;padding:62px 100px;display:flex;align-items:center;gap:85px;position:relative}.copy{width:600px}.brand{display:flex;align-items:center;gap:13px;font-size:24px;font-weight:bold;letter-spacing:-.5px;margin-bottom:58px}.brand img{width:56px;height:56px}.index{color:#a6d8cb;font-size:13px;font-weight:700;letter-spacing:3px;text-transform:uppercase}h1{font-size:57px;line-height:1.05;letter-spacing:-2.8px;margin:18px 0 21px}p{font-size:22px;line-height:1.5;color:#d0e6e0;max-width:475px;margin:0}.foot{position:absolute;bottom:52px;left:100px;font-size:13px;letter-spacing:1px;color:#a6d8cb}.phone{height:605px;width:288px;border-radius:35px;padding:9px;background:#041b1a;border:1px solid #8bb9ac;box-shadow:0 20px 70px #0007;overflow:hidden;flex:none}.phone img{width:100%;height:100%;object-fit:contain;display:block;border-radius:26px;background:#f3f6f5}.line{width:60px;height:4px;background:#f7b955;margin-top:32px;border-radius:4px}</style><div class="stage"><div class="copy"><div class="brand"><img src="data:image/png;base64,'+logo+'">Mission 31</div><div class="index">'+String(index+1).padStart(2,'0')+' / '+chosen.length+'</div><h1>'+htmlEscape(title)+'</h1><p>'+htmlEscape(sub)+'</p><div class="line"></div></div><div class="phone"><img src="data:image/png;base64,'+png+'"></div><div class="foot">MISSION31.VERCEL.APP &nbsp; · &nbsp; DÉMONSTRATION</div></div></html>');
 await studio.screenshot({path:SCENE+'/'+String(index).padStart(2,'0')+'.png'});
}
await browser.close();
// Subtle motion on each real screenshot, with brief dissolves to the dark brand background.
const segments=[];
for(let i=0;i<chosen.length;i++){
 const name=String(i).padStart(2,'0'),src=SCENE+'/'+name+'.png',out=SCENE+'/'+name+'.mp4';segments.push(out);
 execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-y','-i',src,'-vf',"scale=1920:1080,zoompan=z='1.015+0.00017*on':x='iw/2-iw/zoom/2':y='ih/2-ih/zoom/2':d=84:s=1280x720:fps=24,fade=t=in:st=0:d=0.18:color=0x0b302e,fade=t=out:st=3.32:d=0.18:color=0x0b302e",'-t','3.5','-an','-c:v','libx264','-preset','ultrafast','-crf','23','-pix_fmt','yuv420p',out],{stdio:'inherit'});
}
await writeFile(SCENE+'/concat.txt',segments.map(x=>"file '"+path.basename(x)+"'").join('\n')+'\n');
execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-y','-f','concat','-safe','0','-i',SCENE+'/concat.txt','-c','copy','-movflags','+faststart',OUT+'/mission31-presentation.mp4'],{stdio:'inherit'});
await writeFile(OUT+'/README.txt','Captures après installation effective du service worker et disparition vérifiée de la fenêtre d’installation. Captures réelles de la version compilée de Mission31, viewport mobile 390 × 844 (PNG 2x). Données de démonstration fictives, aucune donnée utilisateur réelle ni écriture en production. Les statistiques globales sont simulées à zéro. Écran administration : connexion seulement. Vidéo de présentation silencieuse, 1280 × 720, 24 fps, environ 52,5 s. Les captures complètes sont fournies pour les pages longues.\n');
