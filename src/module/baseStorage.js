import _config from './runtime/config.js';
import {mountElement} from './utils/mount.js';
import Record from './class/record.js';
import unitStorage from './unitStorage.js';
import {deepEqual} from './utils/deepEqual.js';

const RESERVED = new Set(['length','key','setItem','getItem','removeItem','watchItem','unwatchItem','clear','setConfig']);
const COOKIE_ONLY = ['domain','path','period','expires','secure'];

export default class baseStorage{
    #config = Object.assign({},_config);
    #entries = new Map();   // key -> {record,snapshot,mounter,proxy,...}
    [Symbol.toStringTag] = 'baseStorage';
    constructor(){
        let _ = this;
        // 恢复已有数据
        unitStorage.getItems().forEach(([key,data,storageName])=>{
            let entry = _.#createEntry(key,data,{storage:storageName});
            _.#mapProperty(key,entry.snapshot);
        });
        // 其他页面变化时，实时更新(与快照比对,天然过滤回声)
        unitStorage.onChanged((key,data)=>_.#commit(key,data,null,'storage'));
        // 标签页恢复可见时重同步,补发挂起期间可能错过的跨页变化
        if(typeof document!='undefined'){
            document.addEventListener('visibilitychange',function(){
                if(!document.hidden){
                    _.#resync();
                }
            });
        }
    }
    get length(){
        return this.#entries.size;
    }
    setConfig(param){
        Object.assign(this.#config,param);
    }
    key(index){
        return [...this.#entries.keys()][index]||null;
    }
    setItem(key,data,param){
        this.#commit(key,data,param,'local');
    }
    getItem(key,defaultValue){
        let value = this.#entries.get(key)?.record.get();
        return value===undefined||value===null?(defaultValue??null):value;
    }
    unwatchItem(key,callback){
        let entry = this.#entries.get(key);
        if(!entry){
            return;
        }
        if(callback){
            entry.watchers = entry.watchers.filter(task=>task!=callback);
        }else{
            entry.watchers = [];
            if(entry.mounter){
                entry.mounter.unmount();
                entry.mounter = null;
            }
        }
    }
    removeItem(key){
        let entry = this.#entries.get(key);
        if(!entry){
            return;
        }
        unitStorage.removeItem(key);
        this.#entries.delete(key);
        if(!RESERVED.has(key)){
            delete this[key];
        }
        entry.watchers.forEach(task=>task(undefined));   // 通知订阅者数据已删除
    }
    clear(){
        [...this.#entries.keys()].forEach(key=>this.removeItem(key));
    }
    watchItem(key,data,param={}){
        let _ = this;
        let entry = _.#entries.get(key);
        if(entry){
            if(_.#mergeConfig(entry,param)){
                unitStorage.setItem(key,entry.record.get(),entry.record.config);
            }
        }else{
            entry = _.#createEntry(key,data,param);
            _.#bindMount(key,entry);
            _.#mapProperty(key,entry.snapshot);
            unitStorage.setItem(key,entry.record.get(),entry.record.config);
        }
        _.#bindMount(key,entry);
        if(param.onChanged){
            entry.watchers.push(param.onChanged);
            param.onChanged(entry.record.get());   // 与旧行为一致：watch 时先触发一次
        }
        return _.#watchProxy(key,entry);
    }
    // 创建记录条目
    #createEntry(key,data,param){
        let entry = {
            record:new Record(key,data,this.#buildConfig(param)),
            watchers:[],
            mounter:null,
            proxy:null,
            proxyTarget:null,
        };
        entry.snapshot = entry.record.get();
        this.#entries.set(key,entry);
        return entry;
    }
    #buildConfig(param){
        let config = Object.assign({},_config,this.#config,param);
        if(config.storage!='cookie'){
            COOKIE_ONLY.forEach(field=>delete config[field]);
        }
        return config;
    }
    #mergeConfig(entry,param){
        let prev = entry.record.config.storage;
        Object.assign(entry.record.config,param);
        if(entry.record.config.storage!='cookie'){
            COOKIE_ONLY.forEach(field=>delete entry.record.config[field]);
        }
        let migrated = entry.record.config.storage!=prev;
        if(migrated){
            unitStorage.removeItem(entry.record.key);   // 迁移存储介质
        }
        if(param&&param.mount){
            this.#bindMount(entry.record.key,entry);
        }
        return migrated;
    }
    // 绑定表单节点(每个条目只绑一次)
    #bindMount(key,entry){
        const {mount} = entry.record.config;
        if(!mount||entry.mounter){
            return;
        }
        let mounter = mountElement(mount,key);
        if(mounter){
            entry.mounter = mounter;
            mounter.setValue(entry.record.get());
            mounter.onChanged(value=>this.#commit(key,value,null,'mount'));
        }
    }
    // 焦点恢复：以底层存储为准，与快照比对补发错过的变化
    #resync(){
        let _ = this;
        _.#entries.forEach((entry,key)=>{
            _.#commit(key,unitStorage.getItem(key),null,'storage');
        });
    }
    // 统一变更管道：去重 -> 持久化 -> 同步表单 -> 通知订阅
    #commit(key,data,param,origin){
        let _ = this;
        let entry = _.#entries.get(key);
        if(!entry){
            if(origin=='storage'){
                return; // 未知键的外部变化，忽略
            }
            entry = _.#createEntry(key,data,param);
            _.#bindMount(key,entry);
        }else{
            let migrated = origin!='storage'&&_.#mergeConfig(entry,param);
            if(data===undefined){
                _.removeItem(key);
                return;
            }
            if(!migrated&&deepEqual(entry.snapshot,data)){
                return; // 值未变化或广播回声，避免重复触发
            }
            entry.record.set(data);
        }
        let value = entry.record.get();        entry.snapshot = value;
        if(origin!='storage'){
            unitStorage.setItem(key,value,entry.record.config);
        }
        _.#mapProperty(key,value);
        if(entry.mounter&&origin!='mount'){
            entry.mounter.setValue(value);
        }
        entry.watchers.forEach(task=>task(value));
    }
    // watchItem 返回值代理：同帧内多次修改合并为一次提交
    #watchProxy(key,entry){
        if(entry.proxy&&entry.proxyTarget===entry.record.data){
            return entry.proxy;
        }
        let _ = this;
        let target = entry.record.data;
        let pending = false;
        const flush = function(){
            pending = false;
            _.#commit(key,entry.record.get(),null,'local');
        };
        const schedule = function(){
            if(!pending){
                pending = true;
                queueMicrotask(flush);
            }
        };
        entry.proxy = new Proxy(target,{
            set(t,property,value,receiver){
                if(!deepEqual(Reflect.get(t,property,receiver),value)){
                    Reflect.set(t,property,value,receiver);
                    schedule();
                }
                return true;
            },
            deleteProperty(t,property){
                if(property in t){
                    Reflect.deleteProperty(t,property);
                    schedule();
                }
                return true;
            }
        });
        entry.proxyTarget = target;
        return entry.proxy;
    }
    #mapProperty(key,value){
        if(!RESERVED.has(key)){
            this[key] = value;
        }
    }
};
