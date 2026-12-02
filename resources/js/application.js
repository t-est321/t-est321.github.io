// Application logic.
window.ToolHubApplication=(function(){
  const themeCookieName="SizeTheme";
  const favoritesCookieName="SizeFavoritesTools";
  const firstOpenCookieName="SizeFirstOpen";
  const debugProbeCookieName="SizeHubDebugProbe";
  const cookieDays=365;
  const mobileBreakpointQuery="(max-width: 920px)";
  const firstOpenStampPattern=/^\d{4}\.\d{2}\.\d{2} \d{2}:\d{2}:\d{2}\.\d{3}$/;
  const state={
    language:"en",
    theme:"dark",
    favoriteIds:new Set(),
    firstOpenVisible:false,
    favoritesOnly:false,
    toolbarVisible:true,
    hotBarExpanded:true,
    mobileViewport:false,
    selectedSection:"programs",
    activeTag:null,
    searchText:"",
    filteredItems:[],
    detailItemId:null,
    collapsedGroupIds:new Set()
  };
  function initialize(){
    state.mobileViewport=isMobileViewport();
    state.toolbarVisible=!state.mobileViewport;
    state.hotBarExpanded=true;
    readPersistentState();
    bindEvents();
    applyTheme();
    updateFilteredItems();
    requestRender();
  }
  function readPersistentState(){
    const cookieStore=window.ToolHubCookieStore;
    const savedTheme=cookieStore.getCookieValue(themeCookieName);
    if(savedTheme==="light"||savedTheme==="dark"){
      state.theme=savedTheme;
      cookieStore.setCookieValue(themeCookieName,savedTheme,cookieDays);
    }
    const savedFavoritesCookie=cookieStore.getCookieValue(favoritesCookieName);
    const savedFavorites=cookieStore.readJsonCookie(favoritesCookieName,[]);
    if(Array.isArray(savedFavorites)){
      const availableIds=new Set(window.ToolHubData.items.map(function(item){return item.id;}));
      const validFavorites=savedFavorites.filter(function(id){return availableIds.has(id);});
      state.favoriteIds=new Set(validFavorites);
      if(savedFavoritesCookie||validFavorites.length!==savedFavorites.length){
        cookieStore.writeJsonCookie(favoritesCookieName,validFavorites,cookieDays);
      }
    }
    syncFirstOpenPersistence();
  }
  function syncFirstOpenPersistence(){
    const cookieStore=window.ToolHubCookieStore;
    const cookieValue=cookieStore.getCookieValue(firstOpenCookieName);
    const localValue=cookieStore.getLocalValue(firstOpenCookieName);
    const normalizedValue=normalizeFirstOpenValue(cookieValue||localValue);
    if(normalizedValue){
      state.firstOpenVisible=false;
      persistFirstOpenValue(normalizedValue);
      return;
    }
    state.firstOpenVisible=true;
    persistFirstOpenValue(formatFirstOpenStamp(new Date()));
  }
  function normalizeFirstOpenValue(rawValue){
    if(!rawValue){return "";}
    if(firstOpenStampPattern.test(rawValue)){return rawValue;}
    if(/^\d{13}$/.test(rawValue)){
      const numericTime=Number(rawValue);
      if(Number.isFinite(numericTime)){return formatFirstOpenStamp(new Date(numericTime));}
    }
    const parsedTime=Date.parse(rawValue);
    if(Number.isFinite(parsedTime)){return formatFirstOpenStamp(new Date(parsedTime));}
    return "";
  }
  function formatFirstOpenStamp(date){
    return date.getFullYear()+"."
      +padNumber(date.getMonth()+1,2)+"."
      +padNumber(date.getDate(),2)+" "
      +padNumber(date.getHours(),2)+":"
      +padNumber(date.getMinutes(),2)+":"
      +padNumber(date.getSeconds(),2)+"."
      +padNumber(date.getMilliseconds(),3);
  }
  function padNumber(value,length){
    return String(value).padStart(length,"0");
  }
  function persistFirstOpenValue(value){
    const cookieStore=window.ToolHubCookieStore;
    cookieStore.setCookieValue(firstOpenCookieName,value,cookieDays);
    cookieStore.setLocalValue(firstOpenCookieName,value);
  }
  function bindEvents(){
    document.querySelectorAll(".section-switcher__button").forEach(function(button){
      button.addEventListener("click",function(){
        state.selectedSection=button.dataset.section;
        state.detailItemId=null;
        state.activeTag=null;
        state.collapsedGroupIds.clear();
        updateFilteredItems();
        closeToolbarAfterSelection();
        requestRender();
      });
    });
    document.querySelectorAll(".language-switcher__button").forEach(function(button){
      button.addEventListener("click",function(){
        state.language=button.dataset.language;
        requestRender();
      });
    });
    document.getElementById("hubMenuButton").addEventListener("click",function(){
      state.hotBarExpanded=!state.hotBarExpanded;
      requestRender();
    });
    document.getElementById("toolbarToggleButton").addEventListener("click",function(){
      state.toolbarVisible=!state.toolbarVisible;
      requestRender();
    });
    const toolbarMobileToggleButton=document.getElementById("toolbarMobileToggleButton");
    if(toolbarMobileToggleButton)toolbarMobileToggleButton.addEventListener("click",function(){
      state.toolbarVisible=!state.toolbarVisible;
      requestRender();
    });
    document.getElementById("toolbarCloseButton").addEventListener("click",function(){
      state.toolbarVisible=false;
      requestRender();
    });
    document.getElementById("toolbarOverlay").addEventListener("click",function(){
      state.toolbarVisible=false;
      requestRender();
    });
    document.getElementById("themeToggleButton").addEventListener("click",toggleTheme);
    document.getElementById("favoritesOnlyButton").addEventListener("click",function(){
      state.favoritesOnly=!state.favoritesOnly;
      state.detailItemId=null;
      updateFilteredItems();
      requestRender();
    });
    document.getElementById("searchInput").addEventListener("input",function(event){
      state.searchText=event.target.value.trim().toLowerCase();
      state.detailItemId=null;
      updateFilteredItems();
      requestRender();
    });
    document.getElementById("clearFiltersButton").addEventListener("click",function(){
      state.activeTag=null;
      state.searchText="";
      state.favoritesOnly=false;
      state.detailItemId=null;
      state.collapsedGroupIds.clear();
      document.getElementById("searchInput").value="";
      updateFilteredItems();
      closeToolbarAfterSelection();
      requestRender();
    });
    document.getElementById("welcomeCloseButton").addEventListener("click",dismissFirstOpenPanel);
    document.getElementById("detailCloseButton").addEventListener("click",closeDetails);
    document.getElementById("debugCheckCookies").addEventListener("click",checkCookieStorage);
    document.getElementById("debugClearCookies").addEventListener("click",clearSavedCookies);
    document.getElementById("debugShowFirstVisit").addEventListener("click",showFirstVisitPanel);
    document.getElementById("debugTools").addEventListener("toggle",function(event){
      document.getElementById("debugButton").setAttribute("aria-expanded",String(event.currentTarget.open));
    });
    document.addEventListener("click",function(event){
      const debugTools=document.getElementById("debugTools");
      if(debugTools.open&&!debugTools.contains(event.target)){debugTools.open=false;}
    });
    document.body.addEventListener("click",handleBodyClick);
    window.addEventListener("resize",syncResponsiveState);
    document.addEventListener("keydown",handleKeyboardShortcuts);
  }
  function handleKeyboardShortcuts(event){
    if(event.key!=="Escape"){return;}
    const debugTools=document.getElementById("debugTools");
    if(debugTools.open){
      debugTools.open=false;
      document.getElementById("debugButton").focus();
      return;
    }
    if(state.detailItemId){
      closeDetails();
      return;
    }
    if(state.toolbarVisible&&isMobileViewport()){
      state.toolbarVisible=false;
      requestRender();
      return;
    }
    if(state.hotBarExpanded){
      state.hotBarExpanded=false;
      requestRender();
    }
  }
  function handleBodyClick(event){
    const favoriteButton=event.target.closest("[data-tool-id]");
    if(favoriteButton){
      toggleFavorite(favoriteButton.dataset.toolId);
      return;
    }
    const tagButton=event.target.closest("[data-tag]");
    if(tagButton&&tagButton.classList.contains("tag-button")){
      state.activeTag=tagButton.dataset.tag||null;
      state.detailItemId=null;
      state.collapsedGroupIds.clear();
      updateFilteredItems();
      closeToolbarAfterSelection();
      requestRender();
      return;
    }
    const detailButton=event.target.closest("[data-detail-id]");
    if(detailButton){
      openDetails(detailButton.dataset.detailId);
      return;
    }
    const groupToggleButton=event.target.closest("[data-group-toggle]");
    if(groupToggleButton){
      toggleGroupState(groupToggleButton.dataset.groupToggle);
    }
  }
  function toggleGroupState(groupId){
    const willCollapse=!state.collapsedGroupIds.has(groupId);
    if(willCollapse){state.collapsedGroupIds.add(groupId);}else{state.collapsedGroupIds.delete(groupId);}
    const header=Array.from(document.querySelectorAll("[data-group-toggle]")).find(function(button){return button.dataset.groupToggle===groupId;});
    if(!header){requestRender();return;}
    const body=header.nextElementSibling;
    const inner=body&&body.querySelector(".group-section__body-inner");
    header.classList.toggle("is-collapsed",willCollapse);
    header.setAttribute("aria-expanded",String(!willCollapse));
    if(body){body.classList.toggle("is-collapsed",willCollapse);}
    if(inner){inner.toggleAttribute("inert",willCollapse);}
  }
  function toggleTheme(){
    state.theme=state.theme==="dark"?"light":"dark";
    applyTheme();
    window.ToolHubCookieStore.setCookieValue(themeCookieName,state.theme,cookieDays);
    requestRender();
  }
  function applyTheme(){
    document.body.classList.toggle("theme-dark",state.theme==="dark");
    document.body.classList.toggle("theme-light",state.theme==="light");
  }
  function toggleFavorite(toolId){
    if(state.favoriteIds.has(toolId)){state.favoriteIds.delete(toolId);}else{state.favoriteIds.add(toolId);}
    window.ToolHubCookieStore.writeJsonCookie(favoritesCookieName,Array.from(state.favoriteIds),cookieDays);
    updateFilteredItems();
    ensureDetailItemStillVisible();
    requestRender();
  }
  function setDebugResult(message,isError){
    const result=document.getElementById("debugResult");
    result.textContent=message;
    result.dataset.status=isError?"error":"success";
  }
  function checkCookieStorage(){
    const cookieStore=window.ToolHubCookieStore;
    const marker="probe-"+Date.now()+"-"+Math.random().toString(36).slice(2);
    let saved=false,removed=false;
    try{
      cookieStore.setCookieValue(debugProbeCookieName,marker,1);
      saved=cookieStore.getCookieValue(debugProbeCookieName)===marker;
      cookieStore.setCookieValue(debugProbeCookieName,"",-1);
      removed=cookieStore.getCookieValue(debugProbeCookieName)==="";
    }catch(error){
      saved=false;
    }
    const preferenceCookieCount=[themeCookieName,favoritesCookieName,firstOpenCookieName]
      .filter(function(name){return cookieStore.getCookieValue(name)!=="";}).length;
    const localization=window.ToolHubLocalization;
    const status=saved&&removed
      ?localization.getText(state.language,"debugProbePassed")
      :localization.getText(state.language,"debugProbeFailed");
    setDebugResult(status+" "+localization.getText(state.language,"debugPrefsStored")+" "+preferenceCookieCount+"/3.",!(saved&&removed));
  }
  function clearSavedCookies(){
    const cookieStore=window.ToolHubCookieStore;
    [themeCookieName,favoritesCookieName,firstOpenCookieName,debugProbeCookieName].forEach(function(name){
      cookieStore.setCookieValue(name,"",-1);
    });
    cookieStore.removeLocalValue(firstOpenCookieName);
    state.theme="dark";
    state.favoriteIds.clear();
    state.favoritesOnly=false;
    state.firstOpenVisible=true;
    applyTheme();
    updateFilteredItems();
    requestRender();
    setDebugResult(window.ToolHubLocalization.getText(state.language,"debugCleared"),false);
  }
  function showFirstVisitPanel(){
    state.firstOpenVisible=true;
    requestRender();
    document.getElementById("welcomePanel").scrollIntoView({
      block:"center",
      behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth"
    });
    setDebugResult(window.ToolHubLocalization.getText(state.language,"debugFirstVisitShown"),false);
  }
  function dismissFirstOpenPanel(){
    state.firstOpenVisible=false;
    requestRender();
  }
  function closeDetails(){
    state.detailItemId=null;
    requestRender();
  }
  function openDetails(detailItemId){
    state.detailItemId=detailItemId;
    requestRender({scrollDetail:true});
  }
  function renderFirstOpenPanel(){
    document.getElementById("welcomePanel").classList.toggle("is-hidden",!state.firstOpenVisible);
  }
  function requestRender(options){
    window.ToolHubRenderer.renderApplication(state);
    renderFirstOpenPanel();
    if(options&&options.scrollDetail&&state.detailItemId){
      requestAnimationFrame(function(){
        const detailPanel=document.getElementById("detailPanel");
        if(detailPanel&&!detailPanel.classList.contains("is-hidden")){detailPanel.scrollIntoView({behavior:"smooth",block:"start"});}
      });
    }
  }
  function syncResponsiveState(){
    const mobileNow=isMobileViewport();
    if(mobileNow!==state.mobileViewport){
      state.mobileViewport=mobileNow;
      if(mobileNow){
        state.toolbarVisible=false;
        state.hotBarExpanded=true;
      }else{
        state.toolbarVisible=true;
        state.hotBarExpanded=true;
      }
    }
    requestRender();
  }
  function updateFilteredItems(){
    state.filteredItems=getVisibleItemsForSection(state.selectedSection).filter(function(item){
      const tagAllowed=!state.activeTag||item.tags.includes(state.activeTag);
      const favoritesAllowed=!state.favoritesOnly||state.favoriteIds.has(item.id);
      const searchAllowed=matchesSearch(item,state.searchText,state.language);
      return tagAllowed&&favoritesAllowed&&searchAllowed;
    });
  }
  function ensureDetailItemStillVisible(){
    if(!state.detailItemId){return;}
    const detailStillVisible=state.filteredItems.some(function(item){return item.id===state.detailItemId;});
    if(!detailStillVisible){state.detailItemId=null;}
  }
  function matchesSearch(item,searchText,language){
    if(!searchText){return true;}
    const localization=window.ToolHubLocalization;
    const haystack=[
      localization.getLocalizedValue(item.title,language),
      localization.getLocalizedValue(item.description,language),
      localization.getLocalizedValue(item.status,language),
      localization.getText(language,"sectionNames."+item.section),
      ...item.tags,
      ...item.tags.map(function(tag){return localization.getTagLabel(tag,language);})
    ].join(" ").toLowerCase();
    return haystack.includes(searchText);
  }
  function closeToolbarAfterSelection(){
    if(!isMobileViewport()){return;}
    state.toolbarVisible=false;
  }
  function getVisibleItemsForSection(sectionName){
    return window.ToolHubData.items.filter(function(item){return item.section===sectionName;});
  }
  function isMobileViewport(){
    return typeof window.matchMedia==="function"&&window.matchMedia(mobileBreakpointQuery).matches;
  }
  document.addEventListener("DOMContentLoaded",initialize);
  return{getVisibleItemsForSection,isMobileViewport};
})();
