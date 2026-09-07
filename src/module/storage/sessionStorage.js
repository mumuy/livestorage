// sessionStorage
let taskList = [];

window.addEventListener('storage',function(event){
    taskList.forEach(function(task){
        if(event.newValue){
            task(event.key,event.newValue);
        }
    });
});
export default {
    setItem:function(...param){
        sessionStorage.setItem(...param);
        taskList.forEach(function(task){
            task(...param);
        });
    },
    getItem:function(...param){
        return sessionStorage.getItem(...param);
    },
    removeItem:function(...param){
        sessionStorage.removeItem(...param);
    },
    getItems(){
        return Object.entries(sessionStorage);
    },
    onChanged(task){
        taskList.push(task);
    }
};