// Cookie helpers.
window.ToolHubCookieStore=(function(){
  function getCookieValue(name){
    const cookieSource=typeof document!=="undefined"&&typeof document.cookie==="string"?document.cookie:"";
    const safeName=name.replace(/[.*+?^${}()|[\]\\]/g,"\\$&");
    const match=cookieSource.match(new RegExp("(?:^|; )"+safeName+"=([^;]*)"));
    if(!match){return "";}
    try{return decodeURIComponent(match[1]);}catch(error){return match[1];}
  }
  function setCookieValue(name,value,days){
    if(typeof document==="undefined"){return;}
    const expirationDate=new Date();
    expirationDate.setTime(expirationDate.getTime()+days*24*60*60*1000);
    document.cookie=name+"="+encodeURIComponent(value)+"; expires="+expirationDate.toUTCString()+"; path=/; SameSite=Lax";
  }
  function getLocalValue(name){
    try{
      if(typeof localStorage==="undefined"){return "";}
      const value=localStorage.getItem(name);
      return typeof value==="string"?value:"";
    }catch(error){
      return "";
    }
  }
  function setLocalValue(name,value){
    try{
      if(typeof localStorage==="undefined"){return;}
      localStorage.setItem(name,String(value));
    }catch(error){}
  }
  function removeLocalValue(name){
    try{
      if(typeof localStorage==="undefined"){return;}
      localStorage.removeItem(name);
    }catch(error){}
  }
  function readJsonCookie(name,fallbackValue){
    try{
      const rawValue=getCookieValue(name);
      return rawValue?JSON.parse(rawValue):fallbackValue;
    }catch(error){
      return fallbackValue;
    }
  }
  function writeJsonCookie(name,value,days){
    setCookieValue(name,JSON.stringify(value),days);
  }
  return{getCookieValue,setCookieValue,getLocalValue,setLocalValue,removeLocalValue,readJsonCookie,writeJsonCookie};
})();
