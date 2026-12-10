/*
 * 深度比较,用于变更去重
*/
import { isTypeOf, isArray } from "./type.js";

export function deepEqual(a,b){
    if(a===b){
        return true;
    }
    const type = isTypeOf(a);
    if(type!==isTypeOf(b)){
        return false;
    }
    if(type==='Number'){
        return Number.isNaN(a)&&Number.isNaN(b);
    }
    if(type==='Date'){
        return a.getTime()==b.getTime();
    }
    if(type==='RegExp'){
        return String(a)==String(b);
    }
    if(type==='Map'||type==='Set'){
        return deepEqual(type==='Map'?[...a.entries()]:[...a],type==='Map'?[...b.entries()]:[...b]);
    }
    if(type==='Object'){
        const keys = Object.keys(a);
        if(keys.length!=Object.keys(b).length){
            return false;
        }
        return keys.every(key=>key in b&&deepEqual(a[key],b[key]));
    }
    if(isArray(a)){
        return a.length==b.length&&a.every((item,i)=>deepEqual(item,b[i]));
    }
    return false;
}
