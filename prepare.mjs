import './assets.mjs'
import {createAvatar} from '@dicebear/core'
import * as style from '@dicebear/avataaars'
import fs from 'node:fs'
;['shortWaved','bun','shortCurly','shortRound','bob'].forEach((top,i)=>{
const hair=['352724','412721','3d2821','643925','462b25'][i]
fs.writeFileSync('public/'+i+'.svg',createAvatar(style,{seed:'person'+i,style:['default'],top:[top],topProbability:100,accessoriesProbability:0,facialHairProbability:i===0?100:0,facialHair:['beardLight'],facialHairColor:[hair],hairColor:[hair],skinColor:[i===0?'e7ac78':'fac797'],eyebrows:['default'],eyes:[i===3?'happy':'default'],mouth:['smile'],clothing:['shirtCrewNeck'],clothesColor:[['3966bc','da6688','33946a','d28828','845ad0'][i]],scale:115,translateY:3}).toString())
})
fs.mkdirSync('public/ocr',{recursive:true})
for(const file of ['tesseract.js/dist/worker.min.js','tesseract.js-core/tesseract-core-lstm.wasm.js','@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz'])fs.copyFileSync('node_modules/'+file,'public/ocr/'+file.split('/').pop())
