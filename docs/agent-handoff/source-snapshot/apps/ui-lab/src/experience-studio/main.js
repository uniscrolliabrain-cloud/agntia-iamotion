import './studio.css';
import {mountDesks} from './desks.js';
import {mountProjectMonitors} from './project-monitors.js';
const root=document.querySelector('#desks');const dispose=mountDesks(root),disposeMonitors=mountProjectMonitors(root);window.addEventListener('pagehide',()=>{try{disposeMonitors();}finally{dispose();}},{once:true});
