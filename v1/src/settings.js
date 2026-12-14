export function read(key){
 try{return window.localStorage.getItem('orange-'+key)}catch{return null}
}
export function save(key,value){
 try{window.localStorage.setItem('orange-'+key,value)}catch{}
}
