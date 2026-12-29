// Application logic.
window.ToolHubApplication=(function(){
  const themeCookieName="SizeTheme";
  const favoritesCookieName="SizeFavoritesTools";
  const favoritesSeedCookieName="SizeFavoritesSeed";
  const favoritesSeedVersion="v7";
  const legacyFirstOpenCookieName="SizeFirstOpen";
  const debugProbeCookieName="SizeHubDebugProbe";
  const cookieDays=365;
  const mobileBreakpointQuery="(max-width: 920px)";
  const state={
    language:"en",
    theme:"dark",
    favoriteIds:new Set(),
    // Track expanded descriptions so filtering and language changes do not collapse them.
    expandedDescriptionIds:new Set(),
    favoritesOnly:false,
    storageManagerVisible:false,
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
  const orbitalNoteIds=["IFFiFOQvc5","7pOBtnJnbq","f72D5ac1X2"];
  const orbitalNoteIdSet=new Set(orbitalNoteIds);
  const localStorageTypicalQuotaBytes=5*1024*1024;
  let _orbitalCleanupSnapshot=null;
  let _debugReturnFocus=null;
  let _screenshotReturnFocus=null;
  let _detailReturnFocus=null;
  function initialize(){
    state.mobileViewport=isMobileViewport();
    state.toolbarVisible=!state.mobileViewport;
    state.hotBarExpanded=true;
    readPersistentState();
    bindEvents();
    applyTheme();
    updateFilteredItems();
    requestRender();
    showOrbitalCleanupIfNeeded();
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
    const initialFavorites=savedFavoritesCookie
      ?(Array.isArray(savedFavorites)?savedFavorites:[])
      :[];
    const availableIds=new Set(window.ToolHubData.items.map(function(item){return item.id;}));
    const seedVersion=cookieStore.getCookieValue(favoritesSeedCookieName);
    const removalIds=new Set(Array.isArray(window.ToolHubData.favoriteRemovalToolIds)
      ?window.ToolHubData.favoriteRemovalToolIds.filter(function(id){return availableIds.has(id);})
      :[]);
    // On the one-time v7 migration, remove legacy auto-seeded IDs and retain other saved favorites.
    const favoriteIdsToUse=seedVersion===favoritesSeedVersion
      ?initialFavorites
      :initialFavorites.filter(function(id){return !removalIds.has(id);});
    if(seedVersion!==favoritesSeedVersion){
      cookieStore.setCookieValue(favoritesSeedCookieName,favoritesSeedVersion,cookieDays);
    }
    const validFavorites=favoriteIdsToUse.filter(function(id){return availableIds.has(id);});
    state.favoriteIds=new Set(validFavorites);
    if(savedFavoritesCookie||validFavorites.length!==favoriteIdsToUse.length||validFavorites.length||seedVersion!==favoritesSeedVersion){
      cookieStore.writeJsonCookie(favoritesCookieName,validFavorites,cookieDays);
    }
  }
  function orbitalRecordId(value){
    if(!value||typeof value!=="object"||Array.isArray(value))return "";
    const entry=Object.keys(value).find(function(key){return key.toLowerCase()==="notedataid";});
    return entry?String(value[entry]||""):"";
  }
  function scanOrbitalNotes(){
    const found=new Set(),literalKeys=[];
    try{
      for(let i=0;i<localStorage.length;i++){
        const key=localStorage.key(i)||"";
        const prefix="ORBITAL_NOTES:notedataid=";
        if(key.startsWith(prefix)){
          const id=key.slice(prefix.length);
          if(orbitalNoteIdSet.has(id)){found.add(id);literalKeys.push(key);}
        }
      }
      const raw=localStorage.getItem("ORBITAL_NOTES");
      if(raw!==null){
        try{
          const parsed=JSON.parse(raw);
          const visit=function(value){
            if(Array.isArray(value)){value.forEach(visit);return;}
            if(!value||typeof value!=="object")return;
            const id=orbitalRecordId(value);
            if(orbitalNoteIdSet.has(id))found.add(id);
            Object.keys(value).forEach(function(key){if(orbitalNoteIdSet.has(key))found.add(key);visit(value[key]);});
          };
          visit(parsed);
        }catch(error){/* A malformed ORBITAL_NOTES value is never rewritten automatically. */}
      }
    }catch(error){return{ids:[],literalKeys:[],error:error};}
    return{ids:orbitalNoteIds.filter(function(id){return found.has(id);}),literalKeys:literalKeys,error:null};
  }
  function estimateLocalStorageUsage(){
    try{
      const storage=window.localStorage;let codeUnits=0;
      for(let i=0;i<storage.length;i++){
        const key=storage.key(i)||"",value=storage.getItem(key)||"";
        // localStorage stores DOMStrings; two bytes per UTF-16 code unit is a consistent estimate.
        codeUnits+=key.length+value.length;
      }
      return{available:true,usedBytes:codeUnits*2,keyCount:storage.length,quotaBytes:localStorageTypicalQuotaBytes};
    }catch(error){return{available:false,usedBytes:0,keyCount:0,quotaBytes:localStorageTypicalQuotaBytes,error:error};}
  }
  function formatLocalStorageBytes(bytes,language){
    const value=Math.max(0,Number(bytes)||0),ru=language==="ru";
    if(value<1024)return `${Math.round(value)} ${ru?"Б":"B"}`;
    if(value<1024*1024){const kib=value/1024;return `${kib.toFixed(kib<10?1:0)} ${ru?"КиБ":"KiB"}`;}
    return `${(value/(1024*1024)).toFixed(2)} ${ru?"МиБ":"MiB"}`;
  }
  function updateOrbitalStorageMeter(){
    const estimate=estimateLocalStorageUsage(),track=document.getElementById("orbitalStorageMeter"),fill=document.getElementById("orbitalStorageMeterFill"),percentNode=document.getElementById("orbitalStorageMeterPercent"),summaryEn=document.getElementById("orbitalStorageMeterSummaryEn"),summaryRu=document.getElementById("orbitalStorageMeterSummaryRu");
    if(!track||!fill||!percentNode||!summaryEn||!summaryRu)return estimate;
    const localization=window.ToolHubLocalization,get=function(language,key){return localization.getText(language,key)||"";};
    if(!estimate.available){
      summaryEn.textContent=get("en","orbitalStorageUnavailable");summaryRu.textContent=get("ru","orbitalStorageUnavailable");
      percentNode.textContent="—%";fill.style.width="0%";fill.classList.remove("is-near-limit","is-over-limit");
      track.setAttribute("aria-valuenow","0");track.setAttribute("aria-valuetext",get("en","orbitalStorageUnavailable")+" / "+get("ru","orbitalStorageUnavailable"));
      return estimate;
    }
    const rawPercent=estimate.usedBytes/estimate.quotaBytes*100,displayPercent=Math.min(100,rawPercent),percentValueText=rawPercent>0&&rawPercent<0.05?"<0.1":rawPercent.toFixed(1),percentLabel=rawPercent>=100?"≥100%":percentValueText+"%",usedEn=formatLocalStorageBytes(estimate.usedBytes,"en"),usedRu=formatLocalStorageBytes(estimate.usedBytes,"ru"),quotaEn=formatLocalStorageBytes(estimate.quotaBytes,"en"),quotaRu=formatLocalStorageBytes(estimate.quotaBytes,"ru"),localizationUsage=get("en","orbitalStorageUsage"),localizationUsageRu=get("ru","orbitalStorageUsage");
    summaryEn.textContent=localizationUsage.replace("{used}",usedEn).replace("{quota}",quotaEn).replace("{keys}",String(estimate.keyCount));
    summaryRu.textContent=localizationUsageRu.replace("{used}",usedRu).replace("{quota}",quotaRu).replace("{keys}",String(estimate.keyCount));
    percentNode.textContent=percentLabel;fill.style.width=displayPercent+"%";
    fill.classList.toggle("is-near-limit",rawPercent>=80&&rawPercent<100);fill.classList.toggle("is-over-limit",rawPercent>=100);
    track.setAttribute("aria-valuenow",String(displayPercent.toFixed(1)));
    const percentText=rawPercent>=100?get("en","orbitalStorageOverflow"):get("en","orbitalStoragePercent").replace("{percent}",percentValueText);
    const percentTextRu=rawPercent>=100?get("ru","orbitalStorageOverflow"):get("ru","orbitalStoragePercent").replace("{percent}",percentValueText);
    track.setAttribute("aria-valuetext",percentText+" / "+percentTextRu);
    return estimate;
  }
  function orbitalCleanValue(value){
    if(!value||typeof value!=="object")return{value:value,removed:false,remove:false};
    if(!Array.isArray(value)&&orbitalNoteIdSet.has(orbitalRecordId(value)))return{value:null,removed:true,remove:true};
    let removed=false;
    if(Array.isArray(value)){
      const next=[];
      value.forEach(function(item){
        if(item&&typeof item==="object"&&!Array.isArray(item)&&orbitalNoteIdSet.has(orbitalRecordId(item))){removed=true;return;}
        const child=orbitalCleanValue(item);removed=removed||child.removed;if(!child.remove)next.push(child.value);
      });
      return{value:next,removed:removed,remove:false};
    }
    const next={};
    Object.keys(value).forEach(function(key){
      if(orbitalNoteIdSet.has(key)){removed=true;return;}
      const child=orbitalCleanValue(value[key]);removed=removed||child.removed;if(!child.remove)next[key]=child.value;
    });
    return{value:next,removed:removed,remove:false};
  }
  function renderOrbitalCleanupDialog(ids){
    const localization=window.ToolHubLocalization;
    const get=function(language,key){return localization.getText(language,key)||"";};
    ["Eyebrow","Title","Description","Clear"].forEach(function(name){
      const key=name==="Eyebrow"?"orbitalCleanupEyebrow":name==="Title"?"orbitalCleanupTitle":name==="Description"?"orbitalCleanupDescription":"orbitalCleanupClear";
      const en=document.getElementById("orbitalCleanup"+name+"En"),ru=document.getElementById("orbitalCleanup"+name+"Ru");
      if(en)en.textContent=get("en",key);if(ru)ru.textContent=get("ru",key);
    });
    const entries=document.getElementById("orbitalCleanupEntries");
    entries.textContent="";
    ids.forEach(function(id){
      const row=document.createElement("li"),code=document.createElement("code");
      code.textContent="ORBITAL_NOTES:notedataid="+id;row.appendChild(code);entries.appendChild(row);
    });
    const button=document.getElementById("orbitalCleanupClear");
    if(button){button.dataset.cleanupComplete="false";const en=document.getElementById("orbitalCleanupClearEn"),ru=document.getElementById("orbitalCleanupClearRu");if(en)en.textContent=get("en","orbitalCleanupClear");if(ru)ru.textContent=get("ru","orbitalCleanupClear");}
    updateOrbitalStorageMeter();
    const dialog=document.getElementById("orbitalCleanupDialog");
    if(dialog&&!dialog.open){
      document.body.classList.add("orbital-cleanup-open");dialog.showModal();
      const title=document.getElementById("orbitalCleanupTitle");
      if(title&&typeof title.focus==="function")title.focus({preventScroll:true});
      dialog.scrollTop=0;
    }
  }
  function setOrbitalCleanupStatus(success){
    const node=document.getElementById("orbitalCleanupStatus");
    if(!node)return;
    const localization=window.ToolHubLocalization;
    node.textContent=(localization.getText("en",success?"orbitalCleanupCleared":"orbitalCleanupFailed")||"")+" / "+(localization.getText("ru",success?"orbitalCleanupCleared":"orbitalCleanupFailed")||"");
  }
  function setOrbitalCleanupComplete(){
    const localization=window.ToolHubLocalization,button=document.getElementById("orbitalCleanupClear");
    if(!button)return;
    button.dataset.cleanupComplete="true";
    const en=document.getElementById("orbitalCleanupClearEn"),ru=document.getElementById("orbitalCleanupClearRu");
    if(en)en.textContent=localization.getText("en","orbitalCleanupDone")||"Continue";
    if(ru)ru.textContent=localization.getText("ru","orbitalCleanupDone")||"Продолжить";
  }
  function closeOrbitalCleanupDialog(){
    const dialog=document.getElementById("orbitalCleanupDialog");
    document.body.classList.remove("orbital-cleanup-open");
    if(dialog&&dialog.open)dialog.close("done");
  }
  function clearOrbitalNotes(){
    const scan=scanOrbitalNotes();if(scan.error){updateOrbitalStorageMeter();setOrbitalCleanupStatus(false);return false;}
    try{
      scan.literalKeys.forEach(function(key){localStorage.removeItem(key);});
      const raw=localStorage.getItem("ORBITAL_NOTES");
      if(raw!==null){
        let parsed;
        try{parsed=JSON.parse(raw);}catch(error){parsed=null;}
        if(parsed!==null){
          const cleaned=orbitalCleanValue(parsed);
          if(cleaned.removed){
            if(cleaned.remove)localStorage.removeItem("ORBITAL_NOTES");
            else localStorage.setItem("ORBITAL_NOTES",JSON.stringify(cleaned.value));
          }
        }
      }
      const remaining=scanOrbitalNotes();
      const success=!remaining.error&&remaining.ids.length===0;
      updateOrbitalStorageMeter();setOrbitalCleanupStatus(success);
      if(success)setOrbitalCleanupComplete();
      return success;
    }catch(error){updateOrbitalStorageMeter();setOrbitalCleanupStatus(false);return false;}
  }
  function bindOrbitalCleanupDialog(){
    const dialog=document.getElementById("orbitalCleanupDialog"),button=document.getElementById("orbitalCleanupClear");
    if(!dialog||!button)return;
    dialog.addEventListener("cancel",function(event){if(button.dataset.cleanupComplete!=="true")event.preventDefault();else document.body.classList.remove("orbital-cleanup-open");});
    dialog.addEventListener("click",function(event){
      if(event.target!==dialog)return;
      if(button.dataset.cleanupComplete==="true")closeOrbitalCleanupDialog();else event.preventDefault();
    });
    button.addEventListener("click",function(){
      if(button.dataset.cleanupComplete==="true"){closeOrbitalCleanupDialog();return;}
      clearOrbitalNotes();
    });
    window.addEventListener("storage",function(){if(dialog.open)updateOrbitalStorageMeter();});
  }
  function showOrbitalCleanupIfNeeded(){
    _orbitalCleanupSnapshot=scanOrbitalNotes();
    if(_orbitalCleanupSnapshot.ids.length)renderOrbitalCleanupDialog(_orbitalCleanupSnapshot.ids);
  }
  function bindEvents(){
    bindOrbitalCleanupDialog();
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
    document.getElementById("toolbarToggleButton").addEventListener("click",toggleToolbarVisibility);
    const toolbarMobileToggleButton=document.getElementById("toolbarMobileToggleButton");
    if(toolbarMobileToggleButton)toolbarMobileToggleButton.addEventListener("click",toggleToolbarVisibility);
    document.getElementById("toolbarCloseButton").addEventListener("click",function(){
      state.toolbarVisible=false;
      requestRender();
    });
    document.getElementById("toolbarOverlay").addEventListener("click",function(){
      state.toolbarVisible=false;
      requestRender();
    });
    document.getElementById("themeToggleButton").addEventListener("click",toggleTheme);
    document.getElementById("favoritesOnlyButton").addEventListener("click",toggleFavoritesOnly);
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
    document.getElementById("detailCloseButton").addEventListener("click",closeDetails);
    const screenshotViewerDialog=document.getElementById("screenshotViewerDialog");
    document.getElementById("screenshotViewerCloseButton").addEventListener("click",function(){closeScreenshotViewer(true);});
    screenshotViewerDialog.addEventListener("click",function(event){
      if(event.target===screenshotViewerDialog)closeScreenshotViewer(true);
    });
    screenshotViewerDialog.addEventListener("cancel",function(event){
      event.preventDefault();
      closeScreenshotViewer(true);
    });
    document.getElementById("debugCheckCookies").addEventListener("click",checkCookieStorage);
    document.getElementById("debugClearCookies").addEventListener("click",clearSavedCookies);
    document.getElementById("debugTools").addEventListener("toggle",function(event){
      document.getElementById("debugButton").setAttribute("aria-expanded",String(event.currentTarget.open));
    });
    const shortcutsDialog=document.getElementById("shortcutsDialog");
    document.getElementById("shortcutsCloseButton").addEventListener("click",function(){closeDialog(shortcutsDialog);});
    shortcutsDialog.addEventListener("click",function(event){
      if(event.target!==shortcutsDialog)return;
      const rect=shortcutsDialog.getBoundingClientRect();
      if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom)closeDialog(shortcutsDialog);
    });
    document.addEventListener("click",function(event){
      const debugTools=document.getElementById("debugTools");
      if(debugTools.open&&!debugTools.contains(event.target)){
        debugTools.open=false;
        _debugReturnFocus=null;
      }
    });
    document.body.addEventListener("click",handleBodyClick);
    document.addEventListener("error",handlePreviewImageError,true);
    window.addEventListener("resize",syncResponsiveState);
    document.addEventListener("keydown",handleKeyboardShortcuts);
  }
  function isDialogOpen(dialog){
    return typeof dialog.open==="boolean"?dialog.open:dialog.hasAttribute("open");
  }
  function openScreenshotViewer(trigger){
    const dialog=document.getElementById("screenshotViewerDialog");
    if(isDialogOpen(dialog))return;
    const caption=trigger.dataset.screenshotTitle||"";
    const image=document.getElementById("screenshotViewerImage");
    image.src=trigger.dataset.screenshotSrc||"";
    image.alt=trigger.dataset.screenshotAlt||caption;
    document.getElementById("screenshotViewerTitle").textContent=caption;
    _screenshotReturnFocus=trigger;
    document.body.classList.add("screenshot-viewer-open");
    if(typeof dialog.showModal==="function"){dialog.showModal();}else{dialog.setAttribute("open","");}
    requestAnimationFrame(function(){document.getElementById("screenshotViewerCloseButton").focus({preventScroll:true});});
  }
  function closeScreenshotViewer(restoreFocus){
    const dialog=document.getElementById("screenshotViewerDialog");
    if(isDialogOpen(dialog)){
      if(typeof dialog.close==="function"){dialog.close();}else{dialog.removeAttribute("open");}
    }
    document.body.classList.remove("screenshot-viewer-open");
    const focusTarget=_screenshotReturnFocus;
    _screenshotReturnFocus=null;
    if(restoreFocus){
      requestAnimationFrame(function(){
        const target=focusTarget&&focusTarget.isConnected?focusTarget:document.getElementById("hubMenuButton");
        if(target&&typeof target.focus==="function")target.focus({preventScroll:true});
      });
    }
  }
  function openDialog(dialog){
    if(typeof dialog.showModal==="function"){dialog.showModal();return;}
    dialog.setAttribute("open","");
  }
  function closeDialog(dialog){
    if(typeof dialog.close==="function"){dialog.close();return;}
    dialog.removeAttribute("open");
  }
  function handleKeyboardShortcuts(event){
    const key=String(event.key||"").toLowerCase();
    const code=String(event.code||"");
    const isLetterKey=function(letter){return key===letter||code==="Key"+letter.toUpperCase();};
    const shortcutsDialog=document.getElementById("shortcutsDialog");
    const screenshotViewerDialog=document.getElementById("screenshotViewerDialog");
    if(key==="escape"){
      if(isDialogOpen(screenshotViewerDialog)){event.preventDefault();closeScreenshotViewer(true);return;}
      if(isDialogOpen(shortcutsDialog)){event.preventDefault();closeDialog(shortcutsDialog);return;}
      const debugTools=document.getElementById("debugTools");
      if(debugTools.open){event.preventDefault();closeDebugTools(true);return;}
      if(state.detailItemId){closeDetails();return;}
      if(state.toolbarVisible&&isMobileViewport()){
        state.toolbarVisible=false;
        requestRender();
        return;
      }
      if(state.hotBarExpanded){
        state.hotBarExpanded=false;
        requestRender();
      }
      return;
    }
    if(isDialogOpen(screenshotViewerDialog)||isDialogOpen(shortcutsDialog))return;
    if(event.altKey&&event.shiftKey&&!event.ctrlKey&&!event.metaKey&&isLetterKey("s")){
      event.preventDefault();
      toggleStorageManagerVisibility();
      return;
    }
    if(event.altKey&&event.shiftKey&&!event.ctrlKey&&!event.metaKey&&isLetterKey("d")){
      event.preventDefault();
      toggleDebugTools();
      return;
    }
    if(isTypingTarget(event.target))return;
    if(event.ctrlKey||event.metaKey||event.altKey)return;
    if(key==="?"){
      event.preventDefault();
      openDialog(shortcutsDialog);
      requestAnimationFrame(function(){document.getElementById("shortcutsCloseButton").focus({preventScroll:true});});
      return;
    }
    if(key==="/"||code==="Slash"){
      event.preventDefault();
      if(!state.toolbarVisible){state.toolbarVisible=true;requestRender();}
      requestAnimationFrame(function(){
        const search=document.getElementById("searchInput");
        if(search){search.focus({preventScroll:true});search.select();}
      });
      return;
    }
    if(isLetterKey("f")){
      event.preventDefault();
      if(event.shiftKey){toggleToolbarVisibility();}else{toggleFavoritesOnly();}
      return;
    }
    if(event.shiftKey)return;
    if(isLetterKey("t")){
      event.preventDefault();
      toggleTheme();
      return;
    }
    if(isLetterKey("m")){
      event.preventDefault();
      state.hotBarExpanded=!state.hotBarExpanded;
      requestRender();
    }
  }
  function isTypingTarget(target){
    if(!(target instanceof Element))return false;
    return target.isContentEditable||!!target.closest("input,textarea,select,[contenteditable='true']");
  }
  function toggleStorageManagerVisibility(){
    state.storageManagerVisible=!state.storageManagerVisible;
    if(!state.storageManagerVisible&&state.detailItemId==="storage-manager")state.detailItemId=null;
    updateFilteredItems();
    ensureDetailItemStillVisible();
    const status=document.getElementById("storageManagerVisibilityStatus");
    if(status){
      const messageKey=state.storageManagerVisible?"storageManagerShown":"storageManagerHidden";
      status.textContent=window.ToolHubLocalization.getText(state.language,messageKey);
    }
    requestRender();
  }
  function toggleDebugTools(){
    const debugTools=document.getElementById("debugTools");
    if(debugTools.open){closeDebugTools(true);return;}
    _debugReturnFocus=document.activeElement;
    if(!state.hotBarExpanded){state.hotBarExpanded=true;requestRender();}
    debugTools.open=true;
    requestAnimationFrame(function(){document.getElementById("debugCheckCookies").focus({preventScroll:true});});
  }
  function closeDebugTools(restoreFocus){
    const debugTools=document.getElementById("debugTools");
    if(!debugTools.open)return;
    debugTools.open=false;
    const focusTarget=_debugReturnFocus;
    _debugReturnFocus=null;
    if(restoreFocus){
      requestAnimationFrame(function(){
        const target=focusTarget&&focusTarget!==document.body&&focusTarget!==document.documentElement&&focusTarget.isConnected
          ?focusTarget:document.getElementById("hubMenuButton");
        if(target&&typeof target.focus==="function")target.focus({preventScroll:true});
      });
    }
  }
  function toggleToolbarVisibility(){
    state.toolbarVisible=!state.toolbarVisible;
    requestRender();
  }
  function toggleFavoritesOnly(){
    state.favoritesOnly=!state.favoritesOnly;
    state.detailItemId=null;
    updateFilteredItems();
    requestRender();
  }
  function handleBodyClick(event){
    const screenshotButton=event.target.closest("[data-screenshot-src]");
    if(screenshotButton){
      openScreenshotViewer(screenshotButton);
      return;
    }
    const descriptionToggle=event.target.closest("[data-expand-description]");
    if(descriptionToggle){
      const programId=descriptionToggle.dataset.expandDescription;
      const willExpand=!state.expandedDescriptionIds.has(programId);
      if(willExpand){state.expandedDescriptionIds.add(programId);}else{state.expandedDescriptionIds.delete(programId);}
      const description=descriptionToggle.parentElement.querySelector(".program-description__text");
      if(description)description.classList.toggle("is-expanded",willExpand);
      descriptionToggle.setAttribute("aria-expanded",String(willExpand));
      descriptionToggle.textContent=window.ToolHubLocalization.getText(state.language,willExpand?"descriptionCollapse":"descriptionExpand");
      return;
    }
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
      openDetails(detailButton.dataset.detailId,detailButton);
      return;
    }
    const groupToggleButton=event.target.closest("[data-group-toggle]");
    if(groupToggleButton){
      toggleGroupState(groupToggleButton.dataset.groupToggle);
    }
  }
  function handlePreviewImageError(event){
    const image=event.target;
    if(!(image instanceof HTMLImageElement)||!image.classList.contains("tool-preview-image"))return;
    const button=image.closest("[data-screenshot-src]");
    const fallback=image.dataset.fallbackSrc||"";
    if(fallback&&!image.dataset.fallbackTried){
      image.dataset.fallbackTried="true";
      if(button)button.dataset.screenshotSrc=fallback;
      image.src=fallback;
      return;
    }
    image.hidden=true;
    if(button){
      button.removeAttribute("data-screenshot-src");
      button.disabled=true;
      button.classList.add("preview-image-unavailable");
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
    const themeMeta=document.querySelector('meta[name="theme-color"]');
    if(themeMeta)themeMeta.content=state.theme==="light"?"#f5f7fc":"#090d18";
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
    const preferenceCookieCount=[themeCookieName,favoritesCookieName,favoritesSeedCookieName]
      .filter(function(name){return cookieStore.getCookieValue(name)!=="";}).length;
    const localization=window.ToolHubLocalization;
    const status=saved&&removed
      ?localization.getText(state.language,"debugProbePassed")
      :localization.getText(state.language,"debugProbeFailed");
    renderCookieContents(localization);
    setDebugResult(status+" "+localization.getText(state.language,"debugPrefsStored")+" "+preferenceCookieCount+"/3.",!(saved&&removed));
  }
  function renderCookieContents(localization){
    const node=document.getElementById("debugCookieDump");if(!node)return;
    let entries=[];
    try{
      entries=String(document.cookie||"").split(";").map(function(part){
        const trimmed=part.trim();if(!trimmed)return null;
        const divider=trimmed.indexOf("="),rawName=divider<0?trimmed:trimmed.slice(0,divider),rawValue=divider<0?"":trimmed.slice(divider+1);
        const decode=function(value){try{return decodeURIComponent(value);}catch(error){return value;}};
        return{name:decode(rawName),value:decode(rawValue)};
      }).filter(Boolean);
    }catch(error){entries=[];}
    entries.sort(function(a,b){return a.name.localeCompare(b.name);});
    node.textContent=entries.length
      ?entries.map(function(entry){return entry.name+" = "+entry.value;}).join("\n")
      :(localization.getText(state.language,"debugCookieEmpty")||"No readable cookies are available.");
    node.hidden=false;
  }
  function clearSavedCookies(){
    const cookieStore=window.ToolHubCookieStore;
    [themeCookieName,favoritesCookieName,legacyFirstOpenCookieName,favoritesSeedCookieName,debugProbeCookieName].forEach(function(name){
      cookieStore.setCookieValue(name,"",-1);
    });
    cookieStore.removeLocalValue(legacyFirstOpenCookieName);
    state.theme="dark";
    state.favoriteIds.clear();
    state.favoritesOnly=false;
    applyTheme();
    updateFilteredItems();
    requestRender();
    setDebugResult(window.ToolHubLocalization.getText(state.language,"debugCleared"),false);
  }
  function closeDetails(){
    const focusItemId=_detailReturnFocus;
    _detailReturnFocus=null;
    state.detailItemId=null;
    requestRender();
    requestAnimationFrame(function(){
      const focusTarget=focusItemId
        ?Array.from(document.querySelectorAll("[data-detail-id]")).find(function(button){return button.dataset.detailId===focusItemId;})
        :null;
      const target=focusTarget||document.getElementById("sectionTitle");
      if(target&&typeof target.focus==="function")target.focus({preventScroll:true});
    });
  }
  function openDetails(detailItemId,trigger){
    state.detailItemId=detailItemId;
    _detailReturnFocus=trigger&&trigger.dataset.detailId||detailItemId;
    requestRender({scrollDetail:true});
  }
  function requestRender(options){
    window.ToolHubRenderer.renderApplication(state);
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
      const featuredIds=window.ToolHubData.featuredToolIds||[];
      const tagAllowed=!state.activeTag||(state.activeTag==="Featured"
        ?featuredIds.includes(item.id)
        :item.tags.includes(state.activeTag));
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
      ...item.tags.map(function(tag){return localization.getTagLabel(tag,language);}),
      ...((window.ToolHubData.featuredToolIds||[]).includes(item.id)?[localization.getText(language,"featuredTag"),"Featured"]:[])
    ].join(" ").toLowerCase();
    return haystack.includes(searchText);
  }
  function closeToolbarAfterSelection(){
    if(!isMobileViewport()){return;}
    state.toolbarVisible=false;
  }
  function getVisibleItemsForSection(sectionName){
    return window.ToolHubData.items.filter(function(item){
      return item.section===sectionName&&(item.id!=="storage-manager"||state.storageManagerVisible);
    });
  }
  function isMobileViewport(){
    return typeof window.matchMedia==="function"&&window.matchMedia(mobileBreakpointQuery).matches;
  }
  document.addEventListener("DOMContentLoaded",initialize);
  return{getVisibleItemsForSection,isMobileViewport};
})();
