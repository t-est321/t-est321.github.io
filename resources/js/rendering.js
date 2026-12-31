// Rendering helpers.
window.ToolHubRenderer=(function(){
  const programGroupOrder=["PewPewLive Programs","Scanner","Archive","Encoding","Security","3D","Audio","Design","Developer","Checksum","Hash","Privacy","Art","Game","Simulation","Matrix","Storage","Recovery","Utility"];
  const libraryGroupOrder=["Scanner","QR","Barcode","Library"];
  const fallbackDesktopOptimizedIds=["vector-strike","chess","cib-os"];
  function isDesktopOptimizedProgram(item){
    if(!item||item.section!=="programs")return false;
    const ids=window.ToolHubData.desktopOptimizedToolIds||fallbackDesktopOptimizedIds;
    return ids.includes(item.id);
  }
  function buildDesktopOptimizedBadgeMarkup(item,state){
    if(!isDesktopOptimizedProgram(item))return "";
    const label=window.ToolHubLocalization.getText(state.language,"desktopOptimized")||"Desktop Optimized";
    return '<span class="desktop-optimized-badge" title="'+escapeAttribute(label)+'" aria-label="'+escapeAttribute(label)+'"><svg aria-hidden="true" viewBox="0 0 16 16" focusable="false"><rect x="1.25" y="1.5" width="13.5" height="9.5" rx="1.5"/><path d="M6 13.5h4M8 11v2.5M4.5 14.25h7"/></svg><span>'+escapeHtml(label)+'</span></span>';
  }
  function renderApplication(state){

    applyStaticText(state);
    renderTopBarState(state);
    renderFeaturedRow(state);
    renderFavoritesRow(state);
    renderTagStrip(state);
    renderSectionStack(state);
    renderDetailPanel(state);
    renderToolbarVisibility(state);
    updateDocumentLanguage(state);
    syncDescriptionToggleVisibility();
  }
  function updateDocumentLanguage(state){
    document.documentElement.lang=state.language;
  }
  function syncDescriptionToggleVisibility(){
    document.querySelectorAll("[data-expand-description]").forEach(function(button){
      const description=button.parentElement&&button.parentElement.querySelector(".program-description__text");
      if(!description){button.hidden=true;return;}
      const wasExpanded=description.classList.contains("is-expanded");
      description.classList.remove("is-expanded");
      const collapsedHeight=description.getBoundingClientRect().height;
      description.classList.add("is-expanded");
      const fullHeight=description.getBoundingClientRect().height;
      description.classList.toggle("is-expanded",wasExpanded);
      button.hidden=fullHeight<=collapsedHeight+1;
    });
  }
  function renderTopBarState(state){
    const topBar=document.getElementById("topBar");
    const topBarShell=topBar.closest(".top-bar-shell");
    const menuButton=document.getElementById("hubMenuButton");
    topBar.classList.toggle("is-collapsed",!state.hotBarExpanded);
    if(topBarShell)topBarShell.classList.toggle("is-collapsed",!state.hotBarExpanded);
    menuButton.classList.toggle("is-active",state.hotBarExpanded);
    menuButton.setAttribute("aria-expanded",String(state.hotBarExpanded));
  }
  function renderToolbarVisibility(state){
    const isMobile=window.ToolHubApplication.isMobileViewport();
    const toolbarPanel=document.getElementById("toolbarPanel");
    const toolbarOverlay=document.getElementById("toolbarOverlay");
    toolbarPanel.classList.toggle("is-hidden",!state.toolbarVisible);
    toolbarOverlay.classList.toggle("is-hidden",!(isMobile&&state.toolbarVisible));
    toolbarOverlay.classList.toggle("is-active",isMobile&&state.toolbarVisible);
    document.body.classList.toggle("body-locked",isMobile&&state.toolbarVisible);
    document.body.classList.toggle("filters-open",state.toolbarVisible);
    const closeButton=document.getElementById("toolbarCloseButton");
    if(closeButton){closeButton.setAttribute("aria-controls","toolbarPanel");closeButton.setAttribute("aria-expanded",String(state.toolbarVisible));}
  }
  function applyStaticText(state){
    const localization=window.ToolHubLocalization;
    document.getElementById("sectionProgramsButton").textContent=localization.getText(state.language,"sectionNames.programs");
    document.getElementById("sectionLibrariesButton").textContent=localization.getText(state.language,"sectionNames.libraries");
    document.querySelector(".section-switcher").setAttribute("aria-label",localization.getText(state.language,"sectionSwitcherLabel"));
    const documentariesLink=document.getElementById("documentariesLink");
    if(documentariesLink){
      const documentariesLabel=localization.getText(state.language,"documentariesLink");
      documentariesLink.setAttribute("aria-label",documentariesLabel);
      documentariesLink.setAttribute("aria-pressed",String(state.selectedSection==="documentaries"));
      documentariesLink.setAttribute("title",state.selectedSection==="documentaries"?localization.getText(state.language,"documentariesBackTitle"):documentariesLabel);
      const label=document.getElementById("documentariesLinkLabel");
      if(label)label.textContent=documentariesLabel;
    }
    const sectionButtons=Array.from(document.querySelectorAll(".section-switcher__button"));
    sectionButtons.forEach(function(button){
      const hasItems=window.ToolHubData.items.some(function(item){return item.section===button.dataset.section;});
      button.hidden=!hasItems;
      button.classList.toggle("is-hidden",!hasItems);
    });
    const visibleSectionCount=sectionButtons.filter(function(button){return !button.classList.contains("is-hidden");}).length;
    document.querySelector(".section-switcher").classList.toggle("is-hidden",visibleSectionCount<=1);
    document.getElementById("hubMenuButton").setAttribute("aria-label",localization.getText(state.language,"menuButtonLabel"));
    document.getElementById("skipToContent").textContent=localization.getText(state.language,"skipToContent");
    const settingsButton=document.getElementById("hubSettingsButton"),settingsButtonLabel=document.getElementById("hubSettingsButtonLabel");
    if(settingsButton)settingsButton.setAttribute("aria-label",localization.getText(state.language,"settingsButton"));
    if(settingsButtonLabel)settingsButtonLabel.textContent=localization.getText(state.language,"settingsButton");
    const featuredToggle=document.getElementById("featuredToggleButton"),featuredToggleLabel=document.getElementById("featuredToggleLabel");
    if(featuredToggle){featuredToggle.setAttribute("aria-expanded",String(!state.featuredCollapsed));featuredToggle.setAttribute("aria-label",localization.getText(state.language,state.featuredCollapsed?"featuredExpand":"featuredCollapse"));}
    if(featuredToggleLabel)featuredToggleLabel.textContent=localization.getText(state.language,state.featuredCollapsed?"featuredExpand":"featuredCollapse");
    document.querySelectorAll(".language-switcher__button").forEach(function(button){button.classList.toggle("is-active",button.dataset.language===state.language);});
    const settingsTitle=document.getElementById("hubSettingsTitle"),settingsClose=document.getElementById("hubSettingsCloseButton");
    if(settingsTitle)settingsTitle.textContent=localization.getText(state.language,"settingsTitle");
    if(settingsClose)settingsClose.setAttribute("aria-label",localization.getText(state.language,"settingsClose"));
    const changeLogButton=document.getElementById("changeLogButton"),changeLogButtonLabel=document.getElementById("changeLogButtonLabel");
    if(changeLogButton){changeLogButton.setAttribute("aria-label",localization.getText(state.language,"changeLogButton"));}
    if(changeLogButtonLabel)changeLogButtonLabel.textContent=localization.getText(state.language,"changeLogButton");
    document.getElementById("changeLogTitle").textContent=localization.getText(state.language,"changeLogTitle");
    document.getElementById("changeLogIntro").textContent=localization.getText(state.language,"changeLogIntro");
    document.getElementById("changeLogEntryTitle").textContent=localization.getText(state.language,"changeLogEntryTitle");
    document.getElementById("changeLogEntryDescription").textContent=localization.getText(state.language,"changeLogEntryDescription");
    document.getElementById("changeLogCloseButton").setAttribute("aria-label",localization.getText(state.language,"changeLogClose"));
    document.getElementById("debugButtonText").textContent=localization.getText(state.language,"debugButton");
    document.getElementById("debugButton").setAttribute("aria-label",localization.getText(state.language,"debugMenuLabel"));
    document.getElementById("debugTitle").textContent=localization.getText(state.language,"debugTitle");
    document.getElementById("debugWarning").textContent=localization.getText(state.language,"debugWarning");
    document.getElementById("debugCheckCookiesLabel").textContent=localization.getText(state.language,"debugCheckCookies");
    document.getElementById("debugClearCookiesLabel").textContent=localization.getText(state.language,"debugClearCookies");
    document.getElementById("debugCookieTitle").textContent=localization.getText(state.language,"debugCookieContents");
    document.getElementById("shortcutsTitle").textContent=localization.getText(state.language,"shortcutsTitle");
    document.getElementById("shortcutSearchLabel").textContent=localization.getText(state.language,"shortcutSearch");
    document.getElementById("shortcutFavoritesLabel").textContent=localization.getText(state.language,"shortcutFavorites");
    document.getElementById("shortcutFiltersLabel").textContent=localization.getText(state.language,"shortcutFilters");
    document.getElementById("shortcutThemeLabel").textContent=localization.getText(state.language,"shortcutTheme");
    document.getElementById("shortcutTopBarLabel").textContent=localization.getText(state.language,"shortcutTopBar");
    document.getElementById("shortcutDebugLabel").textContent=localization.getText(state.language,"shortcutDebug");
    document.getElementById("shortcutStorageManagerLabel").textContent=localization.getText(state.language,"shortcutStorageManager");
    document.getElementById("shortcutHelpLabel").textContent=localization.getText(state.language,"shortcutHelp");
    document.getElementById("shortcutEscapeLabel").textContent=localization.getText(state.language,"shortcutEscape");
    document.getElementById("shortcutsHelpHint").textContent=localization.getText(state.language,"shortcutsHint");
    document.getElementById("shortcutsCloseButton").setAttribute("aria-label",localization.getText(state.language,"shortcutsClose"));
    if(!document.getElementById("screenshotViewerDialog").open){
      document.getElementById("screenshotViewerTitle").textContent=localization.getText(state.language,"fullScreenPreview");
    }
    document.getElementById("screenshotViewerCloseLabel").textContent=localization.getText(state.language,"screenshotClose");
    document.getElementById("screenshotViewerCloseButton").setAttribute("aria-label",localization.getText(state.language,"screenshotClose"));
    const featuredEyebrow=document.getElementById("featuredEyebrow");
    const featuredEyebrowText=localization.getText(state.language,"featuredEyebrow")||"";
    featuredEyebrow.textContent=featuredEyebrowText;
    featuredEyebrow.hidden=!featuredEyebrowText;
    document.getElementById("featuredTitle").textContent=localization.getText(state.language,"featuredItemsTitle");
    document.getElementById("favoritesTitle").textContent=localization.getText(state.language,"favoritesProgramsTitle");
    document.getElementById("featuredHintPill").textContent=localization.getText(state.language,"previewScreenshot");
    document.getElementById("catalogEyebrow").textContent=localization.getText(state.language,"liveCatalog");
    document.getElementById("catalogTitle").textContent=localization.getText(state.language,"inlineToolsView");
    document.getElementById("searchInput").placeholder=localization.getText(state.language,"searchPlaceholder");
    document.getElementById("toolbarCloseButton").textContent=localization.getText(state.language,"hidePanel");
    const toolbarToggleButton=document.getElementById("toolbarToggleButton");
    toolbarToggleButton.textContent=state.toolbarVisible?localization.getText(state.language,"hidePanel"):localization.getText(state.language,"showFilters");
    toolbarToggleButton.setAttribute("aria-controls","toolbarPanel");
    toolbarToggleButton.setAttribute("aria-expanded",String(state.toolbarVisible));
    toolbarToggleButton.setAttribute("aria-pressed",String(state.toolbarVisible));
    const toolbarMobileToggleButton=document.getElementById("toolbarMobileToggleButton");
    if(toolbarMobileToggleButton){
      const toggleLabel=localization.getText(state.language,state.toolbarVisible?"hidePanel":"showFilters");
      toolbarMobileToggleButton.setAttribute("aria-label",toggleLabel);
      toolbarMobileToggleButton.setAttribute("aria-expanded",String(state.toolbarVisible));
      toolbarMobileToggleButton.setAttribute("aria-pressed",String(state.toolbarVisible));
      const toggleText=toolbarMobileToggleButton.querySelector(".compact-control-label");
      if(toggleText)toggleText.textContent=toggleLabel;
    }
    document.getElementById("cookieStatusPill").textContent=localization.getText(state.language,"cookiesEnabled");
    document.getElementById("sectionEyebrow").textContent=localization.getText(state.language,"sectionEyebrow."+state.selectedSection);
    document.getElementById("sectionTitle").textContent=localization.getText(state.language,"sectionTitle."+state.selectedSection);
    document.getElementById("clearFiltersButton").textContent=localization.getText(state.language,"clearFilters");
    document.getElementById("detailEyebrow").textContent=localization.getText(state.language,"detailEyebrow");
    const detailCloseButton=document.getElementById("detailCloseButton");
    const detailCloseLabel=localization.getText(state.language,"close");
    detailCloseButton.setAttribute("aria-label",detailCloseLabel);
    detailCloseButton.setAttribute("title",detailCloseLabel);
    document.getElementById("emptyStateTitle").textContent=localization.getText(state.language,"noToolsTitle");
    document.getElementById("emptyStateText").textContent=localization.getText(state.language,"noToolsText");
    document.getElementById("favoritesOnlyLabel").textContent=localization.getText(state.language,"favoritesOnly");
    const currentThemeLabel=state.theme==="dark"?localization.getText(state.language,"themeLabels.dark"):localization.getText(state.language,"themeLabels.light");
    document.getElementById("themeToggleLabel").textContent=currentThemeLabel;
    document.getElementById("themeToggleButton").setAttribute("aria-label",currentThemeLabel);
    document.getElementById("resultCountPill").textContent=buildResultCountText(state.filteredItems.length,state.language);
    document.querySelectorAll(".section-switcher__button").forEach(function(button){
      button.classList.toggle("is-active",button.dataset.section===state.selectedSection);
    });
    document.querySelectorAll(".language-switcher__button").forEach(function(button){
      button.classList.toggle("is-active",button.dataset.language===state.language);
    });
    document.getElementById("favoritesOnlyButton").setAttribute("aria-pressed",String(state.favoritesOnly));
    document.getElementById("favoritesOnlyButton").setAttribute("aria-label",localization.getText(state.language,"favoritesOnly")+" · "+state.favoriteIds.size);
    document.getElementById("favoritesCounter").textContent=String(state.favoriteIds.size);
  }
  function buildResultCountText(count,language){
    const localization=window.ToolHubLocalization;
    let labelKey="resultPlural";
    if(count===1)labelKey="resultSingle";
    else if(language==="ru"&&count%10>=2&&count%10<=4&&(count%100<12||count%100>14))labelKey="resultFew";
    return count+" "+localization.getText(language,labelKey);
  }
  function renderFeaturedRow(state){
    const featuredPanel=document.getElementById("featuredRowPanel");
    const featuredRow=document.getElementById("featuredRow");
    const featuredItems=getFeaturedItems(state);
    if(!featuredItems.length){
      featuredRow.innerHTML="";
      featuredRow.hidden=true;
      featuredPanel.hidden=true;
      featuredPanel.classList.add("is-hidden");
      return;
    }
    featuredPanel.hidden=false;
    featuredPanel.classList.remove("is-hidden");
    featuredPanel.classList.toggle("is-collapsed",Boolean(state.featuredCollapsed));
    featuredRow.hidden=Boolean(state.featuredCollapsed);
    const featuredToggle=document.getElementById("featuredToggleButton");
    if(featuredToggle)featuredToggle.setAttribute("aria-expanded",String(!state.featuredCollapsed));
    featuredRow.innerHTML=featuredItems.map(function(item){
      return buildFeaturedCardMarkup(item,state);
    }).join("");
  }
  function renderFavoritesRow(state){
    const favoritesPanel=document.getElementById("favoritesRowPanel");
    const favoritesRow=document.getElementById("favoritesRow");
    const favoritePrograms=getFavoriteProgramItems(state);
    if(!favoritePrograms.length){
      favoritesRow.innerHTML="";
      favoritesRow.hidden=true;
      favoritesPanel.hidden=true;
      favoritesPanel.classList.add("is-hidden");
      return;
    }
    favoritesPanel.hidden=false;
    favoritesPanel.classList.remove("is-hidden");
    favoritesPanel.classList.remove("is-collapsed");
    favoritesRow.hidden=false;
    favoritesRow.innerHTML=favoritePrograms.map(function(item){
      return buildFeaturedCardMarkup(item,state);
    }).join("");
  }
  function renderTagStrip(state){
    const localization=window.ToolHubLocalization;
    const tagStrip=document.getElementById("tagStrip");
    const visibleItems=window.ToolHubApplication.getVisibleItemsForSection(state.selectedSection);
    const visibleIds=new Set(visibleItems.map(function(item){return item.id;}));
    const assignments=window.ToolHubData.tagProgramIds||{};
    const usedTags=Object.keys(assignments).filter(function(tag){
      return tag!=="Featured"&&(assignments[tag]||[]).some(function(id){return visibleIds.has(id);});
    });
    const featuredIds=assignments.Featured||window.ToolHubData.featuredToolIds||[];
    const hasFeatured=state.selectedSection==="programs"&&featuredIds.some(function(id){return visibleIds.has(id);});
    const tagButtons=['<button class="tag-button '+(state.activeTag===null?'is-active':'')+'" data-tag="">'+escapeHtml(localization.getText(state.language,"allTags"))+'</button>'];
    if(hasFeatured){
      const featuredActive=state.activeTag==="Featured";
      tagButtons.push('<button class="tag-button tag-button--featured '+(featuredActive?'is-active':'')+'" data-tag="Featured">'+escapeHtml(localization.getText(state.language,"featuredTag"))+'</button>');
    }
    usedTags.sort().forEach(function(tag){
      const isActive=state.activeTag===tag;
      tagButtons.push('<button class="tag-button '+(isActive?'is-active':'')+'" data-tag="'+escapeAttribute(tag)+'">'+escapeHtml(localization.getTagLabel(tag,state.language))+'</button>');
    });
    tagStrip.innerHTML=tagButtons.join("");
  }
  function renderSectionStack(state){
    const sectionStack=document.getElementById("sectionStack");
    const emptyState=document.getElementById("emptyState");
    const clearFiltersButton=document.getElementById("clearFiltersButton");
    const catalogItems=getCatalogItems(state);
    clearFiltersButton.classList.toggle("is-hidden",!state.searchText&&!state.activeTag&&!state.favoritesOnly);
    if(!catalogItems.length){
      sectionStack.innerHTML="";
      emptyState.classList.remove("is-hidden");
      emptyState.querySelector("h3").textContent=window.ToolHubLocalization.getText(state.language,"noToolsTitle");
      emptyState.querySelector("p").textContent=window.ToolHubLocalization.getText(state.language,"noToolsText");
      return;
    }
    emptyState.classList.add("is-hidden");
    const groups=buildGroups(catalogItems,state);
    sectionStack.innerHTML=groups.map(function(group){
      return buildGroupMarkup(group,state);
    }).join("");
  }
  function getFeaturedItemIds(){
    const catalog=window.ToolHubData;
    const configured=Array.isArray(catalog.featuredToolIds)
      ?catalog.featuredToolIds
      :catalog.featuredToolId?[catalog.featuredToolId]:[];
    const availableIds=new Set(catalog.items.map(function(item){return item.id;}));
    return Array.from(new Set(configured.filter(function(id){return availableIds.has(id);} )));
  }
  function getFeaturedItems(state){
    if(state.selectedSection!=="programs"){return [];}
    const featuredItemIds=getFeaturedItemIds();
    return state.filteredItems.filter(function(item){return featuredItemIds.includes(item.id);}).sort(function(firstItem,secondItem){
      return featuredItemIds.indexOf(firstItem.id)-featuredItemIds.indexOf(secondItem.id);
    });
  }
  function getFavoriteProgramItems(state){
    if(state.selectedSection!=="programs"){return [];}
    const favoriteIds=Array.from(state.favoriteIds||new Set());
    const programs=window.ToolHubApplication.getVisibleItemsForSection("programs");
    const byId=new Map(programs.map(function(item){return[item.id,item];}));
    return favoriteIds.map(function(id){return byId.get(id);}).filter(Boolean);
  }
  function getCatalogItems(state){
    return state.filteredItems.slice();
  }
  function buildGroups(items,state){
    const groups=[];
    const itemsByGroup=new Map();
    items.forEach(function(item){
      const groupName=resolveGroupName(item,state.selectedSection);
      if(!itemsByGroup.has(groupName)){itemsByGroup.set(groupName,[]);}
      itemsByGroup.get(groupName).push(item);
    });
    const sortedGroupNames=Array.from(itemsByGroup.keys()).sort(function(firstName,secondName){
      return groupSortIndex(firstName,state.selectedSection)-groupSortIndex(secondName,state.selectedSection) || firstName.localeCompare(secondName);
    });
    sortedGroupNames.forEach(function(groupName){
      const title=state.selectedSection==="documentaries"?window.ToolHubLocalization.getText(state.language,"documentariesGroup"):window.ToolHubLocalization.getTagLabel(groupName,state.language);
      groups.push({id:state.selectedSection+"-"+slugify(groupName),title: title,items:itemsByGroup.get(groupName)});
    });
    return groups;
  }
  function resolveGroupName(item,sectionName){
    if(sectionName==="documentaries")return "documentariesGroup";
    const ignoredTags=sectionName==="programs"?["Program","Utility"]:["Library","Utility"];
    const matchingTag=item.tags.find(function(tag){return !ignoredTags.includes(tag);});
    return matchingTag||item.tags[0]||"Utility";
  }
  function groupSortIndex(groupName,sectionName){
    if(sectionName==="documentaries")return 0;
    const order=sectionName==="programs"?programGroupOrder:libraryGroupOrder;
    const index=order.indexOf(groupName);
    return index===-1?order.length+100:index;
  }
  function resolveThemeColor(item){
    const value=item&&typeof item.themeColor==="string"?item.themeColor.trim():"";
    return /^#[0-9a-f]{6}$/i.test(value)?value:"";
  }
  function buildThemeStyle(item){
    const color=resolveThemeColor(item);
    return color?' style="--tool-theme-color:'+escapeAttribute(color)+'"':'';
  }
  function buildFeaturedCardMarkup(item,state){
    const localization=window.ToolHubLocalization;
    const isFavorite=state.favoriteIds.has(item.id);
    const title=localization.getLocalizedValue(item.title,state.language);
    return '<article class="featured-card'+(resolveThemeColor(item)?' featured-card--themed':'')+'"'+buildThemeStyle(item)+'>'
      +'<div class="featured-card__copy">'
      +'<div class="featured-card__topline"><span class="status-pill">'+escapeHtml(localization.getLocalizedValue(item.status,state.language))+'</span><span class="status-pill">'+escapeHtml(localization.getTagLabel(resolveGroupName(item,item.section),state.language))+'</span>'+buildDesktopOptimizedBadgeMarkup(item,state)+'</div>'
      +'<div class="featured-card__title-row">'
      +'<div class="featured-card__title-main">'+buildTitleIconMarkup(item,'title-icon title-icon--large')+'<h3 class="featured-card__title">'+escapeHtml(title)+'</h3></div>'
      +'<button class="tile-favorite-button '+(isFavorite?'is-favorite':'')+'" type="button" data-tool-id="'+escapeAttribute(item.id)+'" aria-pressed="'+String(isFavorite)+'" aria-label="'+escapeAttribute(isFavorite?localization.getText(state.language,"removeFavorite"):localization.getText(state.language,"addFavorite"))+'">'+(isFavorite?'★':'☆')+'</button>'
      +'</div>'
      +buildProgramDescriptionMarkup(item,state,true)
      +'<div class="featured-card__tags">'+item.tags.slice(0,4).map(function(tag){return '<span class="tag-pill">'+escapeHtml(window.ToolHubLocalization.getTagLabel(tag,state.language))+'</span>';}).join("")+'</div>'
      +'<div class="featured-card__actions"><a class="button button--primary" href="'+escapeAttribute(item.filePath)+'">'+escapeHtml(localization.getText(state.language,"openProgram"))+'</a><button class="card-action" type="button" data-detail-id="'+escapeAttribute(item.id)+'">'+escapeHtml(localization.getText(state.language,"detailsTitle"))+'</button></div>'
      +'</div>'
      +'<div class="featured-card__preview '+resolvePreviewTheme(item)+'">'
      +buildPreviewMarkup(item,state,true)
      +'<div class="tool-tile__preview-footer"><span class="preview-badge">'+escapeHtml(localization.getText(state.language,"previewImage"))+'</span><span class="preview-badge">1024×768</span></div>'
      +'</div>'
      +'</article>';
  }
  function buildGroupMarkup(group,state){
    const isCollapsed=state.collapsedGroupIds.has(group.id);
    const bodyId="group-body-"+group.id;
    return '<section class="group-section">'
      +'<button class="group-section__header '+(isCollapsed?'is-collapsed':'')+'" type="button" data-group-toggle="'+escapeAttribute(group.id)+'" aria-expanded="'+String(!isCollapsed)+'" aria-controls="'+escapeAttribute(bodyId)+'">'
      +'<span class="group-section__title-wrap">'
      +'<span class="group-section__title">'+escapeHtml(group.title)+'</span>'
      +'<span class="group-section__count">'+group.items.length+'</span>'
      +'</span>'
      +'<span class="group-section__caret" aria-hidden="true">▾</span>'
      +'</button>'
      +'<div class="group-section__body '+(isCollapsed?'is-collapsed':'')+'" id="'+escapeAttribute(bodyId)+'">'
      +'<div class="group-section__body-inner"'+(isCollapsed?' inert':'')+'>'
      +'<div class="tool-row">'+group.items.map(function(item){return buildTileMarkup(item,state);}).join("")+'</div>'
      +'</div>'
      +'</div>'
      +'</section>';
  }
  function buildTileMarkup(item,state){
    const localization=window.ToolHubLocalization;
    const isFavorite=state.favoriteIds.has(item.id);
    const isProgram=item.section==="programs";
    const isDocumentary=item.section==="documentaries";
    const isFeatured=isProgram&&getFeaturedItemIds().includes(item.id);
    const title=localization.getLocalizedValue(item.title,state.language);
    const hasExternalUrl=Boolean(item.externalUrl);
    const primaryActionLabel=isProgram?localization.getText(state.language,"openProgram"):isDocumentary?localization.getText(state.language,"openDocument"):hasExternalUrl?localization.getText(state.language,"openLibrary"):localization.getText(state.language,"readInline");
    const actionMarkup=isProgram
      ? '<a class="button button--primary" href="'+escapeAttribute(item.filePath)+'">'+escapeHtml(primaryActionLabel)+'</a>'
      : isDocumentary
        ? '<a class="button button--primary" href="'+escapeAttribute(item.filePath)+'" target="_blank" rel="noopener noreferrer">'+escapeHtml(primaryActionLabel)+'</a>'
        : hasExternalUrl
          ? '<a class="link-action" href="'+escapeAttribute(item.externalUrl)+'" target="_blank" rel="noopener noreferrer">'+escapeHtml(primaryActionLabel)+'</a>'
          : '<button class="card-action" type="button" data-detail-id="'+escapeAttribute(item.id)+'">'+escapeHtml(primaryActionLabel)+'</button>';
    return '<article class="tool-tile'+(resolveThemeColor(item)?' tool-tile--themed':'')+'"'+buildThemeStyle(item)+'>'
      +'<div class="tool-tile__title-row">'
      +'<div class="tool-tile__title-main">'+buildTitleIconMarkup(item,'title-icon title-icon--small')+'<div class="tool-tile__title-copy"><h3 class="tool-tile__title">'+escapeHtml(title)+'</h3><div class="tool-tile__title-tags" aria-label="'+escapeAttribute(localization.getText(state.language,"tagsTitle"))+'">'+(isFeatured?'<span class="tag-pill tag-pill--featured">'+escapeHtml(localization.getText(state.language,"featuredTag"))+'</span>':'')+buildDesktopOptimizedBadgeMarkup(item,state)+item.tags.slice(0,isFeatured?2:3).map(function(tag){return '<span class="tag-pill">'+escapeHtml(window.ToolHubLocalization.getTagLabel(tag,state.language))+'</span>';}).join("")+'</div></div></div>'
      +'<button class="tile-favorite-button '+(isFavorite?'is-favorite':'')+'" type="button" data-tool-id="'+escapeAttribute(item.id)+'" aria-pressed="'+String(isFavorite)+'" aria-label="'+escapeAttribute(isFavorite?localization.getText(state.language,"removeFavorite"):localization.getText(state.language,"addFavorite"))+'">'+(isFavorite?'★':'☆')+'</button>'
      +'</div>'
      +'<div class="tool-tile__preview '+resolvePreviewTheme(item)+'">'
      +buildPreviewMarkup(item,state,false)
      +'<div class="tool-tile__preview-footer"><span class="preview-badge">'+escapeHtml(window.ToolHubLocalization.getTagLabel(resolveGroupName(item,item.section),state.language))+'</span><span class="preview-badge">'+escapeHtml(localization.getLocalizedValue(item.status,state.language))+'</span></div>'
      +'</div>'
      +buildProgramDescriptionMarkup(item,state,false)
      +'<div class="tool-tile__actions">'+actionMarkup+'<button class="card-action" type="button" data-detail-id="'+escapeAttribute(item.id)+'">'+escapeHtml(localization.getText(state.language,"detailsTitle"))+'</button></div>'
      +'</article>';
  }
  // Render a clamped program summary with an accessible in-place disclosure button.
  function buildProgramDescriptionMarkup(item,state,isFeaturedCard){
    const localization=window.ToolHubLocalization;
    const isExpanded=Boolean(state.expandedDescriptionIds&&state.expandedDescriptionIds.has(item.id));
    const descriptionId="program-description-"+item.id+(isFeaturedCard?"-featured":"-tile");
    const wrapperClass=isFeaturedCard?"featured-card__description-wrap":"tool-tile__description-wrap";
    const descriptionClass=(isFeaturedCard?"featured-card__description":"tool-tile__description")
      +" program-description__text"+(isExpanded?" is-expanded":"");
    const toggleLabel=localization.getText(state.language,isExpanded?"descriptionCollapse":"descriptionExpand");
    return '<div class="'+wrapperClass+'">'
      +'<p class="'+descriptionClass+'" id="'+escapeAttribute(descriptionId)+'">'+escapeHtml(localization.getLocalizedValue(item.description,state.language))+'</p>'
      +'<button class="description-toggle-button" type="button" data-expand-description="'+escapeAttribute(item.id)+'" aria-controls="'+escapeAttribute(descriptionId)+'" aria-expanded="'+String(isExpanded)+'" hidden>'+escapeHtml(toggleLabel)+'</button>'
      +'</div>';
  }
  function buildTitleIconMarkup(item,className){
    if(!item.iconImage){
      return '<span class="'+className+' title-icon--fallback" aria-hidden="true">'+escapeHtml(resolvePreviewCode(item))+'</span>';
    }
    return '<span class="'+className+'"><img src="'+escapeAttribute(item.iconImage)+'" alt="" aria-hidden="true"></span>';
  }
  function buildPreviewMarkup(item,state,isFeaturedCard){
    const visualAsset=item.previewImage||item.iconImage||"";
    if(visualAsset){
      const title=window.ToolHubLocalization.getLocalizedValue(item.title,state.language);
      return '<div class="tool-preview-image-wrap '+(isFeaturedCard?'tool-preview-image-wrap--featured':'tool-preview-image-wrap--tile')+'">'+buildScreenshotButtonMarkup(visualAsset,title,state,item.previewImage?item.iconImage:'')+'</div>';
    }
    return '<div class="tool-tile__preview-frame"><span class="tool-tile__preview-symbol">'+escapeHtml(resolvePreviewCode(item))+'</span></div>';
  }
  function buildScreenshotButtonMarkup(imageSource,imageTitle,state,fallbackSource){
    const actionLabel=window.ToolHubLocalization.getText(state.language,"viewScreenshot");
    const accessibleLabel=actionLabel+": "+imageTitle;
    const fallbackMarkup=fallbackSource?' data-fallback-src="'+escapeAttribute(fallbackSource)+'"':'';
    return '<button class="tool-preview-image-button" type="button" data-screenshot-src="'+escapeAttribute(imageSource)+'" data-screenshot-alt="'+escapeAttribute(imageTitle)+'" data-screenshot-title="'+escapeAttribute(imageTitle)+'" aria-label="'+escapeAttribute(accessibleLabel)+'" title="'+escapeAttribute(accessibleLabel)+'"><img class="tool-preview-image" src="'+escapeAttribute(imageSource)+'"'+fallbackMarkup+' loading="lazy" decoding="async" alt="" aria-hidden="true"></button>';
  }
  function resolvePreviewTheme(item){
    const tags=item.tags;
    if(tags.includes("Scanner")) return "preview-theme-scanner";
    if(item.section==="documentaries") return "preview-theme-library";
    if(tags.includes("Archive")||tags.includes("Storage")) return "preview-theme-archive";
    if(tags.includes("Encoding")||tags.includes("Matrix")||tags.includes("Security")) return "preview-theme-encoding";
    if(tags.includes("Game")) return "preview-theme-game";
    if(item.section==="libraries") return "preview-theme-library";
    return "preview-theme-default";
  }
  function resolvePreviewCode(item){
    if(item.previewCode)return String(item.previewCode).slice(0,4).toUpperCase();
    const words=window.ToolHubLocalization.getLocalizedValue(item.title,"en").split(/\s+/).filter(Boolean);
    if(item.id==="qr-scanner") return "QR";
    if(item.id==="zip-editor") return "ZIP";
    return words.slice(0,2).map(function(word){return word[0];}).join("").toUpperCase();
  }
  function renderDetailPanel(state){
    const detailPanel=document.getElementById("detailPanel");
    const detailContent=document.getElementById("detailContent");
    if(!state.detailItemId){
      detailPanel.classList.add("is-hidden");
      detailContent.innerHTML="";
      return;
    }
    const item=window.ToolHubData.items.find(function(entry){return entry.id===state.detailItemId;});
    if(!item){
      detailPanel.classList.add("is-hidden");
      detailContent.innerHTML="";
      return;
    }
    const localization=window.ToolHubLocalization;
    const details=localization.getLocalizedValue(item.information||item.details,state.language) || [];
    const informationHeading=localization.getText(state.language,item.information?"informationTitle":"notesTitle");
    const themeColor=resolveThemeColor(item);
    const themeColorMarkup=themeColor
      ? '<div class="detail-sheet__theme-color"><strong>'+escapeHtml(localization.getText(state.language,"themeColorTitle"))+':</strong><span class="detail-sheet__theme-swatch" aria-hidden="true" style="background:'+escapeAttribute(themeColor)+'"></span><code>'+escapeHtml(themeColor.toUpperCase())+'</code></div>'
      : '';
    const tags=item.tags.map(function(tag){return '<span class="tag-pill">'+escapeHtml(window.ToolHubLocalization.getTagLabel(tag,state.language))+'</span>';}).join("");
    const fileMarkup=item.filePath
      ? '<div class="inline-note">'+escapeHtml(localization.getText(state.language,item.section==="documentaries"?"documentLinkNote":"toolLinkNote"))+'<br><strong>'+escapeHtml(localization.getText(state.language,"fileTitle"))+':</strong> '+escapeHtml(item.filePath)+'</div>'
      : item.externalUrl
        ? '<div class="inline-note">'+escapeHtml(localization.getText(state.language,"externalLibraryNote"))+'<br><strong>'+escapeHtml(localization.getText(state.language,"fileTitle"))+':</strong> '+escapeHtml(item.externalUrl)+'</div>'
        : '<div class="inline-note">'+escapeHtml(localization.getText(state.language,"detailInlineNote"))+'</div>';
    const actionMarkup=item.filePath
      ? '<div class="detail-sheet__actions"><a class="button button--primary" href="'+escapeAttribute(item.filePath)+'"'+(item.section==="documentaries"?' target="_blank" rel="noopener noreferrer"':'')+'>'+escapeHtml(localization.getText(state.language,item.section==="documentaries"?"openDocument":"openProgram"))+'</a></div>'
      : item.externalUrl
        ? '<div class="detail-sheet__actions"><a class="button button--primary" href="'+escapeAttribute(item.externalUrl)+'" target="_blank" rel="noopener noreferrer">'+escapeHtml(localization.getText(state.language,"openLibrary"))+'</a></div>'
        : '';
    const detailVisual=item.previewImage||item.iconImage||"";
    const detailImageTitle=localization.getLocalizedValue(item.title,state.language);
    const previewMarkup=detailVisual
      ? '<div class="detail-sheet__preview">'+buildScreenshotButtonMarkup(detailVisual,detailImageTitle,state,item.previewImage?item.iconImage:'')+'</div>'
      : '';
    document.getElementById("detailTitle").textContent=localization.getLocalizedValue(item.title,state.language);
    detailContent.innerHTML='<div class="detail-sheet'+(themeColor?' detail-sheet--themed':'')+'"'+buildThemeStyle(item)+'>'
      +'<div class="detail-panel__tool-top"><div class="detail-sheet__title-with-icon">'+buildTitleIconMarkup(item,'title-icon title-icon--detail')+'<div class="status-pill">'+escapeHtml(localization.getLocalizedValue(item.status,state.language))+'</div><div class="status-pill">'+escapeHtml(localization.getText(state.language,"sectionNames."+item.section))+'</div></div></div>'
      +previewMarkup
      +'<p class="detail-sheet__description">'+escapeHtml(localization.getLocalizedValue(item.description,state.language))+'</p>'
      +themeColorMarkup
      +fileMarkup
      +'<div><h3>'+escapeHtml(localization.getText(state.language,"tagsTitle"))+'</h3><div class="detail-sheet__tags">'+tags+'</div></div>'
      +'<div><h3>'+escapeHtml(informationHeading)+'</h3><ul class="detail-sheet__list">'+details.map(function(line){return '<li>'+escapeHtml(line)+'</li>';}).join("")+'</ul></div>'
      +actionMarkup
      +'</div>';
    detailPanel.classList.remove("is-hidden");
  }
  function slugify(value){
    return String(value).toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"");
  }
  function escapeHtml(value){
    return String(value).replace(/[&<>"']/g,function(character){
      return({"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#39;"})[character];
    });
  }
  function escapeAttribute(value){
    return escapeHtml(value).replace(/`/g,"&#96;");
  }
  return{renderApplication};
})();
