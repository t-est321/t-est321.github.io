// Application logic.
window.ToolHubApplication=(function(){
  const themeCookieName="SizeTheme";
  const favoritesCookieName="SizeFavoritesTools";
  const favoritesSeedCookieName="SizeFavoritesSeed";
  const favoritesSeedVersion="v7";
  const legacyFirstOpenCookieName="SizeFirstOpen";
  const debugProbeCookieName="SizeHubDebugProbe";
  const cookieDays=365;
  const settingsStorageKey="SizeHubSettingsV1";
  const uiStateStorageKey="SizeHubUIStateV1";
  const mobileBreakpointQuery="(max-width: 920px)";
  const defaultSettings=Object.freeze({
    theme:"dark",backgroundColor:"#090d18",accentColor:"#7c8cff",secondaryColor:"#6fe7cd",surfaceColor:"#151e30",textColor:"#f3f6ff",mutedTextColor:"#a9c8ff",
    fontFamily:"system",fontScale:"1",panelOpacity:"88",disableBlur:false,backgroundStyle:"glow",backgroundIntensity:"18",cornerRadius:"18",
    contentWidth:"1440",density:"comfortable",catalogColumns:"auto",previewSize:"medium",showScreenshots:true,showIcons:true,showDescriptions:true,showStatuses:true,showTags:true,showItemCounts:true,previewFit:"cover",catalogSpacing:"comfortable",stickyHeader:true,compactHeader:false,
    shadowStrength:"soft",hoverMotion:"lift",animationSpeed:"standard",language:"auto",rememberFilters:true
  });
  const state={
    language:"en",
    theme:"dark",
    settings:Object.assign({},defaultSettings),
    featuredCollapsed:false,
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
  const orbitalNoteStoragePrefix="__ORBITAL_NOTES__:notedataid=";
  const orbitalNoteIds=["__ORBITAL_NOTES__:notedataid=IFFiFOQvc5","__ORBITAL_NOTES__:notedataid=7pOBtnJnbq","__ORBITAL_NOTES__:notedataid=f72D5ac1X2"];
  const orbitalNoteKeySet=new Set(orbitalNoteIds);
  const orbitalNoteIdSet=new Set(orbitalNoteIds.map(function(key){return key.slice(orbitalNoteStoragePrefix.length);}));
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
    if(window.location.hash==="#documentaries")state.selectedSection="documentaries";
    const searchInput=document.getElementById("searchInput");
    if(searchInput)searchInput.value=state.searchText;
    bindEvents();
    applyTheme();
    applyHubSettings();
    updateFilteredItems();
    requestRender();
    showOrbitalCleanupIfNeeded();
  }
  function readPersistentState(){
    const cookieStore=window.ToolHubCookieStore;
    let savedSettings=null;
    try{savedSettings=JSON.parse(localStorage.getItem(settingsStorageKey)||"null");}catch(error){savedSettings=null;}
    state.settings=normalizeSettings(savedSettings);
    const savedTheme=cookieStore.getCookieValue(themeCookieName);
    if((savedTheme==="light"||savedTheme==="dark")&&!(savedSettings&&Object.prototype.hasOwnProperty.call(savedSettings,"theme"))){
      state.settings.theme=savedTheme;
    }
    state.theme=resolveThemePreference(state.settings.theme);
    state.language=resolveHubLanguage(state.settings.language);
    let savedUi=null;
    if(state.settings.rememberFilters){try{savedUi=JSON.parse(localStorage.getItem(uiStateStorageKey)||"null");}catch(error){savedUi=null;}}
    if(savedUi&&typeof savedUi==="object"){
      if(savedUi.selectedSection==="programs"||savedUi.selectedSection==="libraries"||savedUi.selectedSection==="documentaries")state.selectedSection=savedUi.selectedSection;
      if(typeof savedUi.searchText==="string")state.searchText=savedUi.searchText.slice(0,160);
      if(typeof savedUi.activeTag==="string"||savedUi.activeTag===null)state.activeTag=savedUi.activeTag;
      state.favoritesOnly=Boolean(savedUi.favoritesOnly);
      state.featuredCollapsed=Boolean(savedUi.featuredCollapsed);
      if(Array.isArray(savedUi.collapsedGroupIds))state.collapsedGroupIds=new Set(savedUi.collapsedGroupIds.filter(function(id){return typeof id==="string"&&id.length<120;}));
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
  function normalizeSettings(candidate){
    const result=Object.assign({},defaultSettings);
    if(!candidate||typeof candidate!=="object"||Array.isArray(candidate))return result;
    const enums={
      theme:["dark","light","system"],fontFamily:["system","geometric","mono","serif","rounded","condensed"],fontScale:["0.9","1","1.1","1.2"],
      backgroundStyle:["glow","grid","dots","solid"],cornerRadius:["0","10","18","26"],previewFit:["cover","contain"],catalogSpacing:["compact","comfortable","spacious"],
      contentWidth:["1120","1280","1440","full"],density:["comfortable","compact"],catalogColumns:["auto","2","3","4"],previewSize:["small","medium","large"],
      shadowStrength:["none","soft","strong"],hoverMotion:["none","subtle","lift"],animationSpeed:["off","reduced","standard","quick"],language:["auto","en","ru"]
    };
    Object.keys(result).forEach(function(key){
      const value=candidate[key];
      if(typeof result[key]==="boolean"){if(typeof value==="boolean")result[key]=value;return;}
      if(["backgroundColor","accentColor","secondaryColor","surfaceColor","textColor","mutedTextColor"].includes(key)){
        if(typeof value==="string"&&/^#[0-9a-f]{6}$/i.test(value))result[key]=value.toLowerCase();
        return;
      }
      if(key==="backgroundIntensity"&&Number.isFinite(Number(value))&&Number(value)>=0&&Number(value)<=40){result[key]=String(Math.round(Number(value)));return;}
      if(key==="panelOpacity"&&Number.isFinite(Number(value))&&Number(value)>=45&&Number(value)<=100){result[key]=String(Math.round(Number(value)));return;}
      if(enums[key]&&enums[key].includes(String(value)))result[key]=String(value);
    });
    const legacyMutedColors={"#b2bfd4":"#a9c8ff","#a9b8d9":"#a9c8ff","#7c8aaa":"#a5c5f3","#7e8ba2":"#a5c5f3","#53617a":"#385b8d","#64748b":"#45699f"};
    if(legacyMutedColors[result.mutedTextColor])result.mutedTextColor=legacyMutedColors[result.mutedTextColor];
    return result;
  }
  function resolveThemePreference(preference){
    if(preference==="system"&&typeof window.matchMedia==="function")return window.matchMedia("(prefers-color-scheme: light)").matches?"light":"dark";
    return preference==="light"?"light":"dark";
  }
  function resolveHubLanguage(preference){
    if(preference==="en"||preference==="ru")return preference;
    const systemLanguage=(navigator.languages&&navigator.languages[0]||navigator.language||"en").toLowerCase();
    return systemLanguage.startsWith("ru")?"ru":"en";
  }
  function persistHubSettings(){
    try{localStorage.setItem(settingsStorageKey,JSON.stringify(state.settings));return true;}catch(error){return false;}
  }
  function persistUiState(){
    if(!state.settings.rememberFilters){try{localStorage.removeItem(uiStateStorageKey);}catch(error){}return;}
    const data={selectedSection:state.selectedSection,searchText:state.searchText,activeTag:state.activeTag,favoritesOnly:state.favoritesOnly,featuredCollapsed:state.featuredCollapsed,collapsedGroupIds:Array.from(state.collapsedGroupIds)};
    try{localStorage.setItem(uiStateStorageKey,JSON.stringify(data));}catch(error){}
  }
  function applyHubSettings(){
    const settings=state.settings||defaultSettings,body=document.body,root=document.documentElement,light=state.theme==="light";
    const colors={
      backgroundColor:settings.backgroundColor===defaultSettings.backgroundColor&&light?"#f5f7fc":settings.backgroundColor,
      surfaceColor:settings.surfaceColor===defaultSettings.surfaceColor&&light?"#ffffff":settings.surfaceColor,
      textColor:settings.textColor===defaultSettings.textColor&&light?"#172238":settings.textColor,
      mutedTextColor:settings.mutedTextColor===defaultSettings.mutedTextColor&&light?"#385b8d":settings.mutedTextColor
    };
    const bodyVars={"--hub-bg-color":colors.backgroundColor,"--hub-accent-color":settings.accentColor,"--hub-secondary-color":settings.secondaryColor,"--hub-surface-color":colors.surfaceColor,"--hub-text-color":colors.textColor,"--hub-muted-color":colors.mutedTextColor,"--hub-panel-opacity":settings.panelOpacity+"%","--hub-background-intensity":settings.backgroundIntensity+"%","--hub-content-width":settings.contentWidth==="full"?"100%":settings.contentWidth+"px","--hub-corner-radius":settings.cornerRadius+"px","--hub-shadow":settings.shadowStrength==="none"?"none":settings.shadowStrength==="strong"?"0 22px 56px rgba(0,0,0,.42)":"0 14px 42px rgba(0,0,0,.2)","--hub-motion-duration":settings.animationSpeed==="quick"?"90ms":settings.animationSpeed==="off"?"0ms":"180ms","--accent-primary":settings.accentColor,"--accent-secondary":settings.secondaryColor,"--accent-mint":settings.secondaryColor,"--surface-strong":colors.surfaceColor,"--text-primary":colors.textColor,"--text-secondary":colors.mutedTextColor,"--text-muted":colors.mutedTextColor};
    Object.keys(bodyVars).forEach(function(key){body.style.setProperty(key,bodyVars[key]);});
    root.style.setProperty("--hub-font-scale",settings.fontScale);
    root.style.setProperty("--hub-content-width",bodyVars["--hub-content-width"]);
    body.style.setProperty("--hub-font-family",settings.fontFamily==="mono"?"ui-monospace, SFMono-Regular, Menlo, Consolas, monospace":settings.fontFamily==="geometric"?"Inter, Avenir Next, Montserrat, system-ui, sans-serif":settings.fontFamily==="serif"?"Georgia, 'Times New Roman', serif":settings.fontFamily==="rounded"?"Trebuchet MS, 'Arial Rounded MT Bold', ui-rounded, sans-serif":settings.fontFamily==="condensed"?"Arial Narrow, 'Roboto Condensed', 'Aptos Narrow', sans-serif":"Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif");
    body.style.setProperty("font-family","var(--hub-font-family)");
    body.classList.toggle("hub-background-grid",settings.backgroundStyle==="grid");
    body.classList.toggle("hub-background-dots",settings.backgroundStyle==="dots");
    body.classList.toggle("hub-background-solid",settings.backgroundStyle==="solid");
    body.classList.toggle("hub-surface-custom",true);
    body.classList.toggle("hub-compact",settings.density==="compact");
    body.classList.toggle("hub-sticky-header",settings.stickyHeader);
    body.classList.toggle("hub-compact-header",settings.compactHeader);
    body.classList.toggle("hub-hide-screenshots",!settings.showScreenshots);
    body.classList.toggle("hub-blur-disabled",Boolean(settings.disableBlur));
    body.classList.toggle("hub-hide-icons",!settings.showIcons);
    body.classList.toggle("hub-hide-descriptions",!settings.showDescriptions);
    body.classList.toggle("hub-hide-statuses",!settings.showStatuses);
    body.classList.toggle("hub-hide-tags",!settings.showTags);
    body.classList.toggle("hub-hide-item-counts",!settings.showItemCounts);
    body.classList.toggle("hub-preview-fit-contain",settings.previewFit==="contain");
    ["compact","comfortable","spacious"].forEach(function(spacing){body.classList.toggle("hub-spacing-"+spacing,settings.catalogSpacing===spacing);});
    body.classList.toggle("hub-preview-small",settings.previewSize==="small");
    body.classList.toggle("hub-preview-medium",settings.previewSize==="medium");
    body.classList.toggle("hub-preview-large",settings.previewSize==="large");
    body.classList.toggle("hub-shadow-none",settings.shadowStrength==="none");
    body.classList.toggle("hub-shadow-strong",settings.shadowStrength==="strong");
    body.classList.toggle("hub-hover-none",settings.hoverMotion==="none");
    body.classList.toggle("hub-hover-subtle",settings.hoverMotion==="subtle");
    body.classList.toggle("hub-hover-lift",settings.hoverMotion==="lift");
    body.classList.toggle("hub-motion-off",settings.animationSpeed==="off");
    body.classList.toggle("hub-motion-reduced",settings.animationSpeed==="reduced");
    body.classList.toggle("hub-motion-quick",settings.animationSpeed==="quick");
    body.classList.toggle("hub-motion-standard",settings.animationSpeed==="standard");
    ["auto","2","3","4"].forEach(function(columns){body.classList.toggle("hub-columns-"+columns,settings.catalogColumns===columns);});
    ["0","10","18","26"].forEach(function(radius){body.classList.toggle("hub-radius-"+radius,settings.cornerRadius===radius);});
  }
  function syncSettingsForm(){
    document.querySelectorAll("[data-setting-key]").forEach(function(control){
      const key=control.dataset.settingKey;
      if(!Object.prototype.hasOwnProperty.call(state.settings,key))return;
      if(control.type==="checkbox")control.checked=Boolean(state.settings[key]);
      else control.value=String(state.settings[key]);
      const output=document.querySelector('[data-setting-output="'+key+'"]');
      if(output)output.value=control.value+(control.type==="range"?"%":"");
    });
    document.querySelectorAll("#hubSettingsDialog select option[data-en]").forEach(function(option){
      option.textContent=option.dataset[state.language]||option.dataset.en||option.textContent;
    });
  }
  function setHubSettingsStatus(message,isError){
    const node=document.getElementById("hubSettingsStatus");
    if(!node)return;
    node.textContent=message||"";
    node.dataset.status=isError?"error":"success";
  }
  function onHubSettingChanged(control){
    if(!control||!control.dataset.settingKey)return;
    const key=control.dataset.settingKey;
    const value=control.type==="checkbox"?control.checked:control.value;
    if(state.settings[key]===value)return;
    state.settings=normalizeSettings(Object.assign({},state.settings,{[key]:value}));
    if(key==="theme")state.theme=resolveThemePreference(state.settings.theme);
    if(key==="language")state.language=resolveHubLanguage(state.settings.language);
    if(key==="rememberFilters"&&!state.settings.rememberFilters){try{localStorage.removeItem(uiStateStorageKey);}catch(error){}}
    persistHubSettings();
    if(state.settings.rememberFilters)persistUiState();
    if(key==="theme")window.ToolHubCookieStore.setCookieValue(themeCookieName,state.theme,cookieDays);
    applyTheme();
    applyHubSettings();
    syncSettingsForm();
    requestRender();
    setHubSettingsStatus(window.ToolHubLocalization.getText(state.language,"settingsSaved"),false);
  }
  function bindSettingsDialog(){
    const dialog=document.getElementById("hubSettingsDialog"),openButton=document.getElementById("hubSettingsButton"),backupDialog=document.getElementById("hubBackupDialog");
    if(!dialog||!openButton||!backupDialog)return;
    let backupMode=null,backupPrepared=null,backupInspection=null,backupNameTouched=false,backupOperation=false,backupGeneration=0,backupReadToken=0,backupEstimateToken=0;
    const backupSections=Array.from(backupDialog.querySelectorAll("[data-backup-section]"));
    const backupNameInput=document.getElementById("backupExportFileName");
    const backupSummary=document.getElementById("backupExportSummary");
    const backupFileSummary=document.getElementById("backupFileSummary");
    const backupTransfer=document.getElementById("backupTransferEstimate");
    const backupStatus=document.getElementById("hubBackupStatus");
    const prepareButton=document.getElementById("backupPrepareButton");
    const downloadButton=document.getElementById("backupDownloadButton");
    const applyButton=document.getElementById("backupApplyButton");
    const importInput=document.getElementById("importAllDataInput");
    const backupText=function(en,ru){return state.language==="ru"?ru:en;};
    const selectedBackupSections=function(){return backupSections.filter(function(input){return input.checked&&!input.disabled;}).map(function(input){return input.dataset.backupSection;});};
    const formatBackupBytes=function(bytes){return window.ToolHubBackup.formatBytes(bytes);};
    function setBackupStatus(message,isError){backupStatus.textContent=message||"";backupStatus.dataset.status=isError?"error":"success";}
    function localBackupDate(){const now=new Date(),pad=function(value){return String(value).padStart(2,"0");};return now.getFullYear()+"-"+pad(now.getMonth()+1)+"-"+pad(now.getDate())+"-"+pad(now.getHours())+pad(now.getMinutes());}
    function defaultBackupFileName(sections){const names={localStorage:"localstorage",sessionStorage:"sessionstorage",cookies:"cookies",indexedDB:"indexeddb"};return "size-hub-backup-"+localBackupDate()+"-"+sections.map(function(section){return names[section]||section.toLowerCase();}).join("-")+".json";}
    function sanitizeBackupFileName(value){let name=String(value||"").trim().replace(/[\\/:*?\"<>|\u0000-\u001F]/g,"-").replace(/\s+/g,"-").replace(/-+/g,"-").replace(/^[-.]+|[-.]+$/g,"");if(!name)name=defaultBackupFileName(selectedBackupSections());if(!/\.json$/i.test(name))name+=".json";return name;}
    function invalidatePrepared(){backupGeneration+=1;backupPrepared=null;downloadButton.hidden=true;prepareButton.hidden=backupMode!=="export";if(backupMode==="export")backupSummary.textContent=backupText("Prepare the backup to calculate its exact file size.","Подготовьте копию, чтобы узнать точный размер файла.");}
    function updateReplaceWarning(){const warning=document.getElementById("backupReplaceWarning"),replace=backupMode==="import"&&backupDialog.querySelector('input[name="backupMode"]:checked')?.value==="replace";warning.hidden=!replace;warning.textContent=replace?backupText("Replace clears the selected target section before restoring it. LocalStorage, SessionStorage, and readable cookies may be removed; selecting IndexedDB deletes every IndexedDB database on this site before restoring the backup. This cannot be undone.","Режим «Замена» очищает выбранные разделы на устройстве перед восстановлением. LocalStorage, SessionStorage и доступные cookie могут быть удалены; выбор IndexedDB удалит все базы IndexedDB этого сайта. Отменить это действие нельзя."):"";}
    async function updateBackupEstimate(){
      const token=++backupEstimateToken;
      let required=null,fileBytes=null;
      const restoringOnThisDevice=backupMode==="import";
      if(restoringOnThisDevice&&backupInspection){required=window.ToolHubBackup.estimateRestoreBytes(backupInspection.data,selectedBackupSections());fileBytes=backupInspection.bytes;}
      else if(backupMode==="export"&&backupPrepared){required=window.ToolHubBackup.estimateRestoreBytes(backupPrepared.payload,selectedBackupSections());fileBytes=backupPrepared.bytes;}
      if(required===null){
        backupTransfer.textContent=restoringOnThisDevice
          ?backupText("Select a backup file to estimate its restore size against the destination browser's reported quota.","Выберите файл копии, чтобы сравнить объём восстановления с заявленной квотой браузера на устройстве назначения.")
          :backupText("Prepare the backup to calculate its size. This device cannot inspect another device's quota; check on the destination device during import.","Подготовьте копию, чтобы узнать её размер. Это устройство не может проверить квоту другого устройства; оцените её на целевом устройстве при импорте.");
        return;
      }
      const direction=restoringOnThisDevice
        ?backupText("Approximate restore data for this destination browser","Ориентировочный объём восстановления в этом браузере назначения")
        :backupText("Approximate restore data on the destination device","Ориентировочный объём восстановления на устройстве назначения");
      const parts=[direction+": "+formatBackupBytes(required)];
      if(fileBytes!==null)parts.push(backupText("backup file","файл копии")+": "+formatBackupBytes(fileBytes));
      if(!restoringOnThisDevice){
        parts.push(backupText("The destination is not this device. Open Import on the target (for example, the phone) to compare against its browser quota.","Устройство назначения — не это устройство. Откройте Импорт на целевом устройстве (например, телефоне), чтобы сравнить объём с квотой его браузера."));
        backupTransfer.textContent=parts.join(" · ");
        return;
      }
      let storageEstimate=null;
      try{if(navigator.storage&&typeof navigator.storage.estimate==="function")storageEstimate=await navigator.storage.estimate();}catch(error){}
      if(token!==backupEstimateToken)return;
      if(storageEstimate&&Number.isFinite(storageEstimate.quota)){
        const used=Number(storageEstimate.usage)||0,quota=Math.max(0,Number(storageEstimate.quota)),available=Math.max(0,quota-used);
        parts.push(backupText("destination browser usage","занято в браузере назначения")+" "+formatBackupBytes(used)+" / "+formatBackupBytes(quota));
        parts.push(backupText("quota headroom reported for this destination","заявлено свободного места в браузере назначения")+": "+formatBackupBytes(available));
        if(required>available)parts.push(backupText("The estimated restore size exceeds the quota headroom reported on this destination. Free space or select fewer sections; the estimate is approximate.","Оценка восстановления превышает заявленный запас квоты на устройстве назначения. Освободите место или выберите меньше разделов; оценка приблизительная."));
        else parts.push(backupText("The estimated restore fits within the reported quota headroom, but this is not a guarantee. Some storage types are accounted separately.","Оценка восстановления укладывается в заявленную квоту, но это не гарантия: некоторые типы хранилища учитываются отдельно."));
      }else parts.push(backupText("This destination browser does not report a storage quota. Check free space and proceed cautiously.","Браузер на устройстве назначения не сообщает квоту. Проверьте свободное место и продолжайте осторожно."));
      parts.push(backupText("Quota is a rough estimate for this browser and origin, not free physical RAM or total device storage. LocalStorage, SessionStorage and cookies may be accounted differently.","Квота — приблизительная оценка для этого браузера и сайта, а не объём свободной физической ОЗУ или всего накопителя. LocalStorage, SessionStorage и cookie могут учитываться отдельно."));
      backupTransfer.textContent=parts.join(" · ");
    }
    function openBackupDialog(mode){
      backupMode=mode;backupPrepared=null;backupInspection=null;backupNameTouched=false;backupOperation=false;backupGeneration+=1;backupReadToken+=1;
      backupSections.forEach(function(input){input.checked=true;input.disabled=false;});
      const indexedDBSection=backupSections.find(function(input){return input.dataset.backupSection==="indexedDB";});
      if(indexedDBSection&&mode==="export"&&!window.ToolHubBackup.supportsIndexedDBEnumeration()){indexedDBSection.checked=false;indexedDBSection.disabled=true;}
      if(indexedDBSection&&mode==="import"&&!window.indexedDB){indexedDBSection.checked=false;indexedDBSection.disabled=true;}
      document.getElementById("backupChecksumFieldset").hidden=mode!=="export";
      document.getElementById("backupModeFieldset").hidden=mode!=="import";
      document.getElementById("backupImportFilePicker").hidden=mode!=="import";
      document.getElementById("backupExportNamePicker").hidden=mode!=="export";
      prepareButton.hidden=mode!=="export";prepareButton.disabled=false;downloadButton.hidden=true;downloadButton.disabled=false;
      applyButton.hidden=mode!=="import";applyButton.disabled=true;
      document.getElementById("backupChecksumAlgorithm").value="SHA-256";
      backupNameInput.value=defaultBackupFileName(selectedBackupSections());
      if(importInput)importInput.value="";
      backupFileSummary.textContent=backupText("Choose a backup file to inspect it.","Выберите файл копии для проверки.");
      backupSummary.textContent=backupText("Prepare the backup to calculate its exact file size.","Подготовьте копию, чтобы узнать точный размер файла.");
      backupTransfer.textContent=backupText("Select sections to estimate the data to transfer.","Выберите разделы для оценки объёма переноса.");
      setBackupStatus("",false);updateReplaceWarning();openDialog(backupDialog);updateBackupEstimate();
    }
    openButton.addEventListener("click",function(){syncSettingsForm();setHubSettingsStatus("",false);openDialog(dialog);});
    document.getElementById("hubSettingsCloseButton").addEventListener("click",function(){closeDialog(dialog);});
    dialog.addEventListener("click",function(event){if(event.target===dialog)closeDialog(dialog);});
    dialog.addEventListener("cancel",function(){closeDialog(dialog);});
    dialog.addEventListener("input",function(event){
      const control=event.target.closest("[data-setting-key]");
      if(!control)return;
      const output=document.querySelector('[data-setting-output="'+control.dataset.settingKey+'"]');
      if(output)output.value=control.value+"%";
      if(control.type==="range"||control.type==="color")onHubSettingChanged(control);
    });
    dialog.addEventListener("change",function(event){
      const control=event.target.closest("[data-setting-key]");
      if(control)onHubSettingChanged(control);
    });
    document.getElementById("resetHubSettingsButton").addEventListener("click",function(){
      state.settings=Object.assign({},defaultSettings);
      state.theme=resolveThemePreference(state.settings.theme);
      state.language=resolveHubLanguage(state.settings.language);
      state.featuredCollapsed=false;
      try{localStorage.removeItem(uiStateStorageKey);}catch(error){}
      persistHubSettings();
      window.ToolHubCookieStore.setCookieValue(themeCookieName,state.theme,cookieDays);
      applyTheme();applyHubSettings();syncSettingsForm();requestRender();persistUiState();
      setHubSettingsStatus(window.ToolHubLocalization.getText(state.language,"settingsResetDone"),false);
    });
    document.getElementById("exportAllDataButton").addEventListener("click",function(){openBackupDialog("export");});
    document.getElementById("importAllDataButton").addEventListener("click",function(){openBackupDialog("import");});
    document.getElementById("hubBackupCloseButton").addEventListener("click",function(){closeDialog(backupDialog);});
    document.getElementById("hubBackupCancelButton").addEventListener("click",function(){closeDialog(backupDialog);});
    backupDialog.addEventListener("click",function(event){if(event.target===backupDialog)closeDialog(backupDialog);});
    backupDialog.addEventListener("cancel",function(){closeDialog(backupDialog);});
    backupDialog.addEventListener("change",function(event){
      const sectionControl=event.target.closest("[data-backup-section]");
      if(sectionControl){if(backupMode==="export"){invalidatePrepared();backupNameInput.value=defaultBackupFileName(selectedBackupSections());backupNameTouched=false;}updateBackupEstimate();return;}
      if(event.target.id==="backupChecksumAlgorithm"){invalidatePrepared();updateBackupEstimate();return;}
      if(event.target.name==="backupMode"){updateReplaceWarning();return;}
    });
    backupNameInput.addEventListener("input",function(){backupNameTouched=true;if(backupPrepared){backupSummary.textContent=backupText("File name","Имя файла")+": "+sanitizeBackupFileName(backupNameInput.value)+" · "+formatBackupBytes(backupPrepared.bytes)+" · "+backupPrepared.checksum.algorithm+" "+backupPrepared.checksum.digest;}});
    prepareButton.addEventListener("click",async function(){
      if(backupOperation)return;
      const sections=selectedBackupSections();
      if(!sections.length){setBackupStatus(backupText("Select at least one section.","Выберите хотя бы один раздел."),true);return;}
      const algorithm=document.getElementById("backupChecksumAlgorithm").value;
      const token=++backupGeneration;backupOperation=true;prepareButton.disabled=true;setBackupStatus(backupText("Preparing and checking the backup…","Подготовка копии и вычисление контрольной суммы…"),false);
      try{
        const prepared=await window.ToolHubBackup.createBackup({sections:sections,checksumAlgorithm:algorithm});
        if(token!==backupGeneration)return;
        backupPrepared=prepared;if(!backupNameTouched)backupNameInput.value=defaultBackupFileName(sections);
        backupSummary.textContent=backupText("File name","Имя файла")+": "+sanitizeBackupFileName(backupNameInput.value)+" · "+formatBackupBytes(prepared.bytes)+" · "+prepared.checksum.algorithm+" "+prepared.checksum.digest;
        prepareButton.hidden=true;downloadButton.hidden=false;setBackupStatus(backupText("Backup prepared. Review the file name, exact size, and checksum, then download it.","Копия подготовлена. Проверьте имя, точный размер и контрольную сумму, затем скачайте файл."),false);
        await updateBackupEstimate();
      }catch(error){if(token===backupGeneration)setBackupStatus((error.message||String(error)),true);}
      finally{backupOperation=false;prepareButton.disabled=false;}
    });
    downloadButton.addEventListener("click",function(){
      if(!backupPrepared)return;
      try{const name=window.ToolHubBackup.downloadBackup(backupPrepared,sanitizeBackupFileName(backupNameInput.value));setBackupStatus(backupText("Downloaded ","Скачан файл ")+name+" · "+formatBackupBytes(backupPrepared.bytes),false);setHubSettingsStatus(backupText("Backup downloaded: ","Копия скачана: ")+name,false);}
      catch(error){setBackupStatus(error.message||String(error),true);}
    });
    importInput.addEventListener("change",async function(event){
      const file=event.currentTarget.files&&event.currentTarget.files[0];backupInspection=null;backupPrepared=null;applyButton.disabled=true;const token=++backupReadToken;backupEstimateToken+=1;
      if(!file){backupFileSummary.textContent=backupText("Choose a backup file to inspect it.","Выберите файл копии для проверки.");return;}
      backupFileSummary.textContent=backupText("Checking file and embedded checksum…","Проверка файла и встроенной контрольной суммы…");setBackupStatus("",false);
      try{
        const inspection=await window.ToolHubBackup.readBackup(file);if(token!==backupReadToken)return;backupInspection=inspection;
        const included=new Set(inspection.includedSections);
        backupSections.forEach(function(input){input.disabled=!included.has(input.dataset.backupSection);input.checked=included.has(input.dataset.backupSection);});
        const integrity=inspection.integrity.legacy?backupText("legacy file; no checksum available","старый файл; контрольная сумма отсутствует"):inspection.integrity.algorithm+" "+(inspection.integrity.verified?backupText("verified","проверена"):backupText("not verified","не проверена"))+" · "+inspection.integrity.digest;
        backupFileSummary.textContent=backupText("File","Файл")+": "+inspection.fileName+" · "+formatBackupBytes(inspection.bytes)+" · "+backupText("checksum","контрольная сумма")+": "+integrity;
        applyButton.disabled=selectedBackupSections().length===0;setBackupStatus(inspection.integrity.legacy?backupText("This older backup has no embedded checksum. The file structure was checked, but integrity cannot be verified.","У старой копии нет встроенной контрольной суммы. Структура файла проверена, но целостность подтвердить нельзя."):backupText("File structure and checksum verified. Choose the sections and restore mode.","Структура файла и контрольная сумма проверены. Выберите разделы и режим восстановления."),inspection.integrity.legacy);
        updateReplaceWarning();await updateBackupEstimate();
      }catch(error){if(token!==backupReadToken)return;backupFileSummary.textContent=backupText("Invalid backup: ","Ошибка копии: ")+(error.message||String(error));setBackupStatus(error.message||String(error),true);applyButton.disabled=true;backupTransfer.textContent=backupText("No transfer estimate available until a valid file is selected.","Оценка переноса появится после выбора корректного файла.");}
    });
    applyButton.addEventListener("click",async function(){
      if(!backupInspection||backupOperation)return;
      const sections=selectedBackupSections();if(!sections.length){setBackupStatus(backupText("Select at least one section to restore.","Выберите хотя бы один раздел для восстановления."),true);return;}
      const mode=backupDialog.querySelector('input[name="backupMode"]:checked').value;
      const confirmation=mode==="replace"?backupText("Replace the selected sections on this device with data from ","Заменить выбранные разделы на этом устройстве данными из файла ")+backupInspection.fileName+"? "+backupText("Existing selected data may be permanently removed.","Существующие данные выбранных разделов могут быть удалены безвозвратно."):backupText("Merge data from ","Объединить данные из файла ")+backupInspection.fileName+"? "+backupText("Matching keys and IndexedDB records may be overwritten.","Совпадающие ключи и записи IndexedDB могут быть перезаписаны.");
      if(!window.confirm(confirmation))return;
      backupOperation=true;applyButton.disabled=true;setBackupStatus(backupText("Restoring selected sections…","Восстановление выбранных разделов…"),false);
      try{
        const result=await window.ToolHubBackup.importData(backupInspection.data,{sections:sections,mode:mode});
        const summary=backupText("Restored","Восстановлено")+": "+result.localStorageKeys+" LocalStorage, "+result.sessionStorageKeys+" SessionStorage, "+result.cookies+" cookies, "+result.databases+" IndexedDB "+backupText("database(s)","баз(ы)")+" ("+mode+").";
        setBackupStatus(summary,false);setHubSettingsStatus(backupText("Backup restored. Reloading this page…","Копия восстановлена. Страница перезагружается…"),false);closeDialog(backupDialog);window.setTimeout(function(){window.location.reload();},700);
      }catch(error){setBackupStatus(error.message||String(error),true);setHubSettingsStatus(window.ToolHubLocalization.getText(state.language,"backupImportFailed")+" "+(error.message||String(error)),true);applyButton.disabled=false;}
      finally{backupOperation=false;}
    });
    syncSettingsForm();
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
        if(orbitalNoteKeySet.has(key)){
          const id=key.slice(orbitalNoteStoragePrefix.length);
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
    return{ids:orbitalNoteIds.map(function(key){return key.slice(orbitalNoteStoragePrefix.length);}).filter(function(id){return found.has(id);}),literalKeys:literalKeys,error:null};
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
      code.textContent=orbitalNoteStoragePrefix+id;row.appendChild(code);entries.appendChild(row);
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
    bindSettingsDialog();
    document.querySelectorAll(".section-switcher__button").forEach(function(button){
      button.addEventListener("click",function(){
        state.selectedSection=button.dataset.section;
        state.detailItemId=null;
        state.activeTag=null;
        state.collapsedGroupIds.clear();
        updateFilteredItems();
        persistUiState();
        closeToolbarAfterSelection();
        requestRender();
      });
    });
    const documentariesButton=document.getElementById("documentariesLink");
    if(documentariesButton)documentariesButton.addEventListener("click",function(){
      state.selectedSection=state.selectedSection==="documentaries"?"programs":"documentaries";
      state.detailItemId=null;state.activeTag=null;state.collapsedGroupIds.clear();
      try{
        const nextUrl=window.location.pathname+window.location.search+(state.selectedSection==="documentaries"?"#documentaries":"");
        window.history.replaceState(null,"",nextUrl);
      }catch(error){}
      updateFilteredItems();persistUiState();closeToolbarAfterSelection();requestRender();
    });
    document.querySelectorAll(".language-switcher__button").forEach(function(button){
      button.addEventListener("click",function(){
        state.language=button.dataset.language;
        state.settings.language=button.dataset.language;
        persistHubSettings();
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
    document.getElementById("featuredToggleButton").addEventListener("click",toggleFeatured);
    document.getElementById("searchInput").addEventListener("input",function(event){
      state.searchText=event.target.value.trim().toLowerCase();
      state.detailItemId=null;
      updateFilteredItems();
      persistUiState();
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
      persistUiState();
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
    const changeLogDialog=document.getElementById("changeLogDialog");
    document.getElementById("changeLogButton").addEventListener("click",function(){
      openDialog(changeLogDialog);
      requestAnimationFrame(function(){document.getElementById("changeLogCloseButton").focus({preventScroll:true});});
    });
    document.getElementById("changeLogCloseButton").addEventListener("click",function(){closeDialog(changeLogDialog);});
    changeLogDialog.addEventListener("click",function(event){
      if(event.target!==changeLogDialog)return;
      const rect=changeLogDialog.getBoundingClientRect();
      if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom)closeDialog(changeLogDialog);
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
    const changeLogDialog=document.getElementById("changeLogDialog");
    const screenshotViewerDialog=document.getElementById("screenshotViewerDialog");
    if(key==="escape"){
      if(isDialogOpen(screenshotViewerDialog)){event.preventDefault();closeScreenshotViewer(true);return;}
      if(isDialogOpen(changeLogDialog)){event.preventDefault();closeDialog(changeLogDialog);return;}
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
    if(isDialogOpen(screenshotViewerDialog)||isDialogOpen(shortcutsDialog)||isDialogOpen(changeLogDialog))return;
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
    persistUiState();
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
      persistUiState();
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
    persistUiState();
  }
  function toggleFeatured(){
    state.featuredCollapsed=!state.featuredCollapsed;
    persistUiState();
    requestRender();
  }
  function toggleTheme(){
    state.theme=state.theme==="dark"?"light":"dark";
    state.settings.theme=state.theme;
    persistHubSettings();
    applyTheme();
    applyHubSettings();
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
    state.settings.theme="dark";
    state.favoriteIds.clear();
    state.favoritesOnly=false;
    persistHubSettings();
    applyTheme();
    applyHubSettings();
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
    // Mobile browser chrome can emit resize events while the user scrolls. A full catalog
    // render on every height-only event recreated the cards and looked like auto-refresh.
    if(mobileNow===state.mobileViewport)return;
    state.mobileViewport=mobileNow;
    state.toolbarVisible=!mobileNow;
    state.hotBarExpanded=true;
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
  return{getVisibleItemsForSection,isMobileViewport,getState:function(){return{language:state.language,theme:state.theme,settings:Object.assign({},state.settings),featuredCollapsed:state.featuredCollapsed,selectedSection:state.selectedSection,searchText:state.searchText,favoritesOnly:state.favoritesOnly};}};
})();
