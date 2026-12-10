/*
 * 数据类型判断
*/

export function isTypeOf(data){
    return Object.prototype.toString.call(data).slice(8,-1);
}

export function isObject(value){
    return isTypeOf(value)==='Object';
}

export function isArray(value){
    return isTypeOf(value)==='Array';
}
