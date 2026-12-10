import _peroid from "../runtime/period.js";
import { isObject } from "../utils/type.js";

// cookie
const taskList = [];
const attrMap = {};             // 记录每个键的 domain/path,删除时复用
let cacheRaw = null;
let cacheMap = null;

if(typeof cookieStore!='undefined'){
    cookieStore.addEventListener('change',function(event){
        cacheRaw = null;        // cookie 变化,失效缓存
        event.changed.forEach(function(item){
            taskList.forEach(function(task){
                task(item.name,item.value);
            });
        });
        event.deleted.forEach(function(item){
            taskList.forEach(function(task){
                task(item.name,null);
            });
        });
    });
}

function readMap(){
    if(cacheRaw!==null&&cacheRaw===document.cookie){
        return cacheMap;
    }
    cacheRaw = document.cookie;
    cacheMap = Object.fromEntries(cacheRaw.split(';').map(value=>{
        value = value.trim();
        let index = value.indexOf('=');
        return [value.slice(0,index),value.slice(index+1)];
    }));
    return cacheMap;
}

function periodToMs(period){
    if(isObject(period)){
        return Object.keys(period).reduce((time,field)=>time+(_peroid[field]||0),0);
    }
    return period>0?period:0;
}

export default {
    setItem(key,value,param){
        let {domain,path,period,expires} = param||{};
        attrMap[key] = {domain,path};
        let expires_timestamp = [];
        let ms = periodToMs(period);
        if(ms>0){
            expires_timestamp.push(Date.now()+ms);
        }
        if(expires!=null){
            expires_timestamp.push(expires);
        }
        let attr = `; path=${path||'/'}`;
        if(domain){
            attr += `; domain=${domain}`;
        }
        if(expires_timestamp.length){
            attr += `; expires=${(new Date(Math.min(...expires_timestamp))).toUTCString()}`;
        }
        document.cookie = `${key}=${value}${attr}`;
    },
    getItem(key){
        return readMap()[key]??null;
    },
    removeItem(key){
        let {domain,path} = attrMap[key]||{};
        delete attrMap[key];
        let attr = `; path=${path||'/'}`;
        if(domain){
            attr += `; domain=${domain}`;
        }
        document.cookie = `${key}=;${attr}; expires=${(new Date(0)).toUTCString()}`;
    },
    getItems(){
        return Object.entries(readMap());
    },
    onChanged(task){
        taskList.push(task);
    }
};
