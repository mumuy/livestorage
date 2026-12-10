/*
 * localStorage / sessionStorage 统一适配器
 * 仅负责原生读写与跨页面 storage 事件广播(同页面变更由调用方自行处理)
*/
export function createWebStorage(area){
    const taskList = [];
    const memory = {};   // 写入失败(隐私模式/配额耗尽)时的内存降级层
    const safe = function(task){
        try{
            return task();
        }catch(e){
            return undefined;
        }
    };
    if(typeof window!=='undefined'){
        window.addEventListener('storage',function(event){
            if(event.storageArea!=area){    // 过滤另一种存储介质的串扰
                return;
            }
            // 删除时 event.newValue 为 null,由上层重新读取判定
            taskList.forEach(function(task){
                task(event.key,event.newValue);
            });
        });
    }
    return {
        setItem(key,value){
            if(safe(()=>{area.setItem(key,value); return true;})){
                delete memory[key];
            }else{
                memory[key] = value;
            }
        },
        getItem(key){
            return key in memory?memory[key]:safe(()=>area.getItem(key))??null;
        },
        removeItem(key){
            delete memory[key];
            safe(()=>area.removeItem(key));
        },
        getItems(){
            return safe(()=>Object.entries(area))||[];
        },
        onChanged(task){
            taskList.push(task);
        }
    };
}
