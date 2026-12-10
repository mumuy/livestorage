/*
* 基础记录 - 数据承载体
*/
import { isTypeOf,isArray } from '../utils/type.js';
import structuredClone from '../runtime/structuredClone.js';

export default class Record{
    constructor(key,data,config = {}){
        let _ = this;
        _.key = key;
        _.config = config;
        _.type = isTypeOf(data);
        _.data = {};
        _.set(data);
    }
    // 保存数据(原地替换,保持对象引用稳定)
    set(data){
        const _ = this;
        _.type = isTypeOf(data);
        let temp = ['Object','Array'].includes(_.type)?data:{value:data};
        if(isArray(_.data)!=isArray(temp)){
            _.data = isArray(temp)?[]:{};
        }
        if(isArray(_.data)){
            _.data.length = 0;
            temp.forEach(value=>_.data.push(value));
        }else{
            for(let field in _.data){
                delete _.data[field];
            }
            Object.assign(_.data,temp);
        }
    }
    // 获取数据
    get(){
        const _ = this;
        if(['Object','Array'].includes(_.type)){
            return structuredClone(_.data);
        }
        return _.data.value;
    }
};
