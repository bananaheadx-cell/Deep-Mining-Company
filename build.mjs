import {build} from 'vite'
import fs from 'node:fs'
const assets={}
for(const path of fs.globSync('public/assets/*/*.json')){
 const name=path.split(/[\\/]/).pop().split('.')[0]
 assets[name]={atlas:JSON.parse(fs.readFileSync(path)),url:'data:image/png;base64,'+fs.readFileSync(path.replace('.json','.png'),'base64')}
}
const out=await build({publicDir:false,build:{write:false,lib:{entry:'src/main.ts',name:'DMC',formats:['iife']}}})
const code=[out].flat()[0].output.find(x=>x.type==='chunk').code
const html=fs.readFileSync('index.html','utf8').replace('<link rel="stylesheet" href="/style.css">',()=>'<style>'+fs.readFileSync('style.css','utf8')+'</style>').replace('<script type="module" src="/src/main.ts"></script>',()=>'<script>window.pack='+JSON.stringify(assets)+';<\/script><script>'+code.replaceAll('</script','<\\/script')+'<\/script>')
fs.mkdirSync('dist',{recursive:true})
fs.writeFileSync('dist/Deep Mining Company.html',html)
