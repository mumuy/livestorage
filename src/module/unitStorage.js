/*
    统一各种适配器
    storage  - 存储器类型
    key      - 存储字段键名
    data     - 存储数据序列化
    type     - 存储数据类型
*/
import _cookie from './storage/cookie.js';
import _localStorage from './storage/localStorage.js';
import _sessionStorage from './storage/sessionStorage.js';
import { stringify,parse } from './utils/format.js';
import { encode,decode } from './utils/encrypt.js';

const prefix = '@_';  // 特殊标识，防止格式不兼容
const jsonTag = '{"V":';  // 未加密数据的格式特征

// 映射所有存储器
const storageMap = {};
[
    ['cookie',_cookie],
    ['localStorage',_localStorage],
    ['sessionStorage',_sessionStorage]
].forEach(([name,storage])=>{
    const cache = {};   // 每种存储器独立缓存，避免同名键互相干扰
    storageMap[name] = {
        setItem(key,data,config){
            let dataStr = stringify(data);
            if(config.encode){
                dataStr = encode(dataStr);
            }
            if(cache[key]==dataStr){  // 值未变化，跳过写入
                return;
            }
            cache[key] = dataStr;
            storage.setItem(prefix+key,dataStr,config);
        },
        getItem(key){
            let dataStr = storage.getItem(prefix+key);
            cache[key] = dataStr||null;
            if(!dataStr){
                return undefined;
            }
            if(dataStr.indexOf(jsonTag)==-1){
                dataStr = decode(dataStr);
            }
            return parse(dataStr);
        },
        removeItem(key){
            delete cache[key];    // 清理缓存，否则重写相同值会被跳过
            storage.removeItem(prefix+key);
        },
        getItems(){
            let _ = this;
            return storage.getItems()
                .filter(([key])=>key.startsWith(prefix))
                .map(([key])=>[key.slice(prefix.length),_.getItem(key.slice(prefix.length))])
                .filter(([,data])=>data!==undefined)
                .map(([k,data])=>[k,data,name]);
        },
        onChanged(task){
            let _ = this;
            storage.onChanged(function(key){
                if(key.startsWith(prefix)){
                    let k = key.slice(prefix.length);
                    task(k,_.getItem(k));
                }
            });
        }
    };
});

// 统一操作所有存储器
export default {
    setItem:function(key,data,config){
        storageMap[config.storage].setItem(key,data,config);
    },
    getItem:function(key){
        for(let storage of Object.values(storageMap)){
            let item = storage.getItem(key);
            if(item!==undefined){
                return item;
            }
        }
        return undefined;
    },
    removeItem(key){
        for(let storage of Object.values(storageMap)){
            storage.removeItem(key);
        }
    },
    getItems:function(){
        return Object.values(storageMap).flatMap(storage=>storage.getItems());
    },
    onChanged(task){
        for(let storage of Object.values(storageMap)){
            storage.onChanged(task);
        }
    }
};
