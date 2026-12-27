import { readdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
function walk(path) {for(const entry of readdirSync(path,{withFileTypes:true})){const name=`${path}/${entry.name}`;if(entry.isDirectory())walk(name);else if(name.endsWith('.js')){const r=spawnSync(process.execPath,['--check',name],{encoding:'utf8'});if(r.status){process.stderr.write(r.stderr);process.exit(r.status);}}}}
walk('assets/js');console.log('PASS: application module syntax');
