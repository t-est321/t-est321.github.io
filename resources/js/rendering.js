// Rendering helpers.
window.ToolHubRenderer=(function(){
  const programGroupOrder=["Scanner","Archive","Encoding","Security","Developer","Game","Matrix","Storage","Recovery","Utility"];
  const libraryGroupOrder=["Scanner","QR","Barcode","Library"];
  function renderApplication(state){
    applyStaticText(state);
    renderTopBarState(state);
    renderFeaturedRow(state);
    renderTagStrip(state);
    renderSectionStack(state);
    renderDetailPanel(state);
    renderToolbarVisibility(state);
    updateDocumentLanguage(state);
  }
  function updateDocumentLanguage(state){
    document.documentElement.lang=state.language;
  }
  function renderTopBarState(state){
    const topBar=document.getElementById("topBar");
    const menuButton=document.getElementById("hubMenuButton");
    topBar.classList.toggle("is-collapsed",!state.hotBarExpanded);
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
    const sectionButtons=Array.from(document.querySelectorAll(".section-switcher__button"));
    sectionButtons.forEach(function(button){
      const hasItems=window.ToolHubData.items.some(function(item){return item.section===button.dataset.section;});
      button.hidden=!hasItems;
      button.classList.toggle("is-hidden",!hasItems);
    });
    const visibleSectionCount=sectionButtons.filter(function(button){return !button.classList.contains("is-hidden");}).length;
    document.querySelector(".section-switcher").classList.toggle("is-hidden",visibleSectionCount<=1);
    document.getElementById("hubMenuButton").setAttribute("aria-label",localization.getText(state.language,"menuButtonLabel"));
    document.getElementById("welcomeEyebrow").textContent=localization.getText(state.language,"firstOpen");
    document.getElementById("welcomeTitle").textContent=localization.getText(state.language,"welcomeTitle");
    document.getElementById("welcomeText").textContent=localization.getText(state.language,"welcomeText");
    document.getElementById("welcomeCloseButton").textContent=localization.getText(state.language,"welcomeButton");
    document.getElementById("debugButtonText").textContent=localization.getText(state.language,"debugButton");
    document.getElementById("debugButton").setAttribute("aria-label",localization.getText(state.language,"debugMenuLabel"));
    document.getElementById("debugTitle").textContent=localization.getText(state.language,"debugTitle");
    document.getElementById("debugWarning").textContent=localization.getText(state.language,"debugWarning");
    document.getElementById("debugCheckCookiesLabel").textContent=localization.getText(state.language,"debugCheckCookies");
    document.getElementById("debugClearCookiesLabel").textContent=localization.getText(state.language,"debugClearCookies");
    document.getElementById("debugShowFirstVisitLabel").textContent=localization.getText(state.language,"debugShowFirstVisit");
    document.getElementById("featuredEyebrow").textContent=localization.getText(state.language,"featuredEyebrow");
    document.getElementById("featuredTitle").textContent=localization.getText(state.language,"featuredItemsTitle");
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
    document.getElementById("detailCloseButton").textContent=localization.getText(state.language,"close");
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
    const label=count===1?localization.getText(language,"resultSingle"):localization.getText(language,"resultPlural");
    return count+" "+label;
  }
  function renderFeaturedRow(state){
    const featuredPanel=document.getElementById("featuredRowPanel");
    const featuredRow=document.getElementById("featuredRow");
    const featuredItems=getFeaturedItems(state);
    if(!featuredItems.length){
      featuredRow.innerHTML="";
      featuredPanel.classList.add("is-hidden");
      return;
    }
    featuredPanel.classList.remove("is-hidden");
    featuredRow.innerHTML=featuredItems.map(function(item){
      return buildFeaturedCardMarkup(item,state);
    }).join("");
  }
  function renderTagStrip(state){
    const localization=window.ToolHubLocalization;
    const tagStrip=document.getElementById("tagStrip");
    const visibleItems=window.ToolHubApplication.getVisibleItemsForSection(state.selectedSection);
    const usedTags=new Set();
    visibleItems.forEach(function(item){item.tags.forEach(function(tag){usedTags.add(tag);});});
    const tagButtons=['<button class="tag-button '+(state.activeTag===null?'is-active':'')+'" data-tag="">'+escapeHtml(localization.getText(state.language,"allTags"))+'</button>'];
    Array.from(usedTags).sort().forEach(function(tag){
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
    const featuredItems=getFeaturedItems(state);
    clearFiltersButton.classList.toggle("is-hidden",!state.searchText&&!state.activeTag&&!state.favoritesOnly);
    if(!catalogItems.length){
      sectionStack.innerHTML="";
      emptyState.classList.remove("is-hidden");
      if(featuredItems.length&&state.selectedSection==="programs"){
        emptyState.querySelector("h3").textContent=window.ToolHubLocalization.getText(state.language,"featuredOnlyTitle");
        emptyState.querySelector("p").textContent=window.ToolHubLocalization.getText(state.language,"featuredOnlyText");
      }else{
        emptyState.querySelector("h3").textContent=window.ToolHubLocalization.getText(state.language,"noToolsTitle");
        emptyState.querySelector("p").textContent=window.ToolHubLocalization.getText(state.language,"noToolsText");
      }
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
  function getCatalogItems(state){
    if(state.selectedSection!=="programs"){return state.filteredItems.slice();}
    const featuredItemIds=new Set(getFeaturedItemIds());
    return state.filteredItems.filter(function(item){return !featuredItemIds.has(item.id);});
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
      groups.push({id:state.selectedSection+"-"+slugify(groupName),title:window.ToolHubLocalization.getTagLabel(groupName,state.language),items:itemsByGroup.get(groupName)});
    });
    return groups;
  }
  function resolveGroupName(item,sectionName){
    const ignoredTags=sectionName==="programs"?["Program","Utility"]:["Library","Utility"];
    const matchingTag=item.tags.find(function(tag){return !ignoredTags.includes(tag);});
    return matchingTag||item.tags[0]||"Utility";
  }
  function groupSortIndex(groupName,sectionName){
    const order=sectionName==="programs"?programGroupOrder:libraryGroupOrder;
    const index=order.indexOf(groupName);
    return index===-1?order.length+100:index;
  }
  function buildFeaturedCardMarkup(item,state){
    const localization=window.ToolHubLocalization;
    const isFavorite=state.favoriteIds.has(item.id);
    const title=localization.getLocalizedValue(item.title,state.language);
    const description=localization.getLocalizedValue(item.description,state.language);
    return '<article class="featured-card">'
      +'<div class="featured-card__copy">'
      +'<div class="featured-card__topline"><span class="status-pill">'+escapeHtml(localization.getLocalizedValue(item.status,state.language))+'</span><span class="status-pill">'+escapeHtml(localization.getTagLabel(resolveGroupName(item,item.section),state.language))+'</span></div>'
      +'<div class="featured-card__title-row">'
      +'<div class="featured-card__title-main">'+buildTitleIconMarkup(item,'title-icon title-icon--large')+'<h3 class="featured-card__title">'+escapeHtml(title)+'</h3></div>'
      +'<button class="tile-favorite-button '+(isFavorite?'is-favorite':'')+'" type="button" data-tool-id="'+escapeAttribute(item.id)+'" aria-label="'+escapeAttribute(isFavorite?localization.getText(state.language,"removeFavorite"):localization.getText(state.language,"addFavorite"))+'">'+(isFavorite?'★':'☆')+'</button>'
      +'</div>'
      +'<p class="featured-card__description">'+escapeHtml(description)+'</p>'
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
    const title=localization.getLocalizedValue(item.title,state.language);
    const description=localization.getLocalizedValue(item.description,state.language);
    const hasExternalUrl=Boolean(item.externalUrl);
    const primaryActionLabel=isProgram?localization.getText(state.language,"openProgram"):hasExternalUrl?localization.getText(state.language,"openLibrary"):localization.getText(state.language,"readInline");
    const actionMarkup=isProgram
      ? '<a class="button button--primary" href="'+escapeAttribute(item.filePath)+'">'+escapeHtml(primaryActionLabel)+'</a>'
      : hasExternalUrl
        ? '<a class="link-action" href="'+escapeAttribute(item.externalUrl)+'" target="_blank" rel="noopener noreferrer">'+escapeHtml(primaryActionLabel)+'</a>'
        : '<button class="card-action" type="button" data-detail-id="'+escapeAttribute(item.id)+'">'+escapeHtml(primaryActionLabel)+'</button>';
    return '<article class="tool-tile">'
      +'<div class="tool-tile__title-row">'
      +'<div class="tool-tile__title-main">'+buildTitleIconMarkup(item,'title-icon title-icon--small')+'<h3 class="tool-tile__title">'+escapeHtml(title)+'</h3></div>'
      +'<button class="tile-favorite-button '+(isFavorite?'is-favorite':'')+'" type="button" data-tool-id="'+escapeAttribute(item.id)+'" aria-label="'+escapeAttribute(isFavorite?localization.getText(state.language,"removeFavorite"):localization.getText(state.language,"addFavorite"))+'">'+(isFavorite?'★':'☆')+'</button>'
      +'</div>'
      +'<div class="tool-tile__preview '+resolvePreviewTheme(item)+'">'
      +buildPreviewMarkup(item,state,false)
      +'<div class="tool-tile__preview-footer"><span class="preview-badge">'+escapeHtml(window.ToolHubLocalization.getTagLabel(resolveGroupName(item,item.section),state.language))+'</span><span class="preview-badge">'+escapeHtml(localization.getLocalizedValue(item.status,state.language))+'</span></div>'
      +'</div>'
      +'<p class="tool-tile__description">'+escapeHtml(description)+'</p>'
      +'<div class="tool-tile__tag-row">'+item.tags.slice(0,3).map(function(tag){return '<span class="tag-pill">'+escapeHtml(window.ToolHubLocalization.getTagLabel(tag,state.language))+'</span>';}).join("")+'</div>'
      +'<div class="tool-tile__actions">'+actionMarkup+'<button class="card-action" type="button" data-detail-id="'+escapeAttribute(item.id)+'">'+escapeHtml(localization.getText(state.language,"detailsTitle"))+'</button></div>'
      +'</article>';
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
      return '<div class="tool-preview-image-wrap '+(isFeaturedCard?'tool-preview-image-wrap--featured':'tool-preview-image-wrap--tile')+'"><img class="tool-preview-image" src="'+escapeAttribute(visualAsset)+'" alt="'+escapeAttribute(window.ToolHubLocalization.getLocalizedValue(item.title,state.language))+'"></div>';
    }
    return '<div class="tool-tile__preview-frame"><span class="tool-tile__preview-symbol">'+escapeHtml(resolvePreviewCode(item))+'</span></div>';
  }
  function resolvePreviewTheme(item){
    const tags=item.tags;
    if(tags.includes("Scanner")) return "preview-theme-scanner";
    if(tags.includes("Archive")||tags.includes("Storage")) return "preview-theme-archive";
    if(tags.includes("Encoding")||tags.includes("Matrix")||tags.includes("Security")) return "preview-theme-encoding";
    if(tags.includes("Game")) return "preview-theme-game";
    if(item.section==="libraries") return "preview-theme-library";
    return "preview-theme-default";
  }
  function resolvePreviewCode(item){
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
    const details=localization.getLocalizedValue(item.details,state.language) || [];
    const tags=item.tags.map(function(tag){return '<span class="tag-pill">'+escapeHtml(window.ToolHubLocalization.getTagLabel(tag,state.language))+'</span>';}).join("");
    const fileMarkup=item.filePath
      ? '<div class="inline-note">'+escapeHtml(localization.getText(state.language,"toolLinkNote"))+'<br><strong>'+escapeHtml(localization.getText(state.language,"fileTitle"))+':</strong> '+escapeHtml(item.filePath)+'</div>'
      : item.externalUrl
        ? '<div class="inline-note">'+escapeHtml(localization.getText(state.language,"externalLibraryNote"))+'<br><strong>'+escapeHtml(localization.getText(state.language,"fileTitle"))+':</strong> '+escapeHtml(item.externalUrl)+'</div>'
        : '<div class="inline-note">'+escapeHtml(localization.getText(state.language,"detailInlineNote"))+'</div>';
    const actionMarkup=item.filePath
      ? '<div class="detail-sheet__actions"><a class="button button--primary" href="'+escapeAttribute(item.filePath)+'">'+escapeHtml(localization.getText(state.language,"openProgram"))+'</a></div>'
      : item.externalUrl
        ? '<div class="detail-sheet__actions"><a class="button button--primary" href="'+escapeAttribute(item.externalUrl)+'" target="_blank" rel="noopener noreferrer">'+escapeHtml(localization.getText(state.language,"openLibrary"))+'</a></div>'
        : '';
    const detailVisual=item.previewImage||item.iconImage||"";
    const previewMarkup=detailVisual
      ? '<div class="detail-sheet__preview"><img class="tool-preview-image" src="'+escapeAttribute(detailVisual)+'" alt="'+escapeAttribute(localization.getLocalizedValue(item.title,state.language))+'"></div>'
      : '';
    document.getElementById("detailTitle").textContent=localization.getLocalizedValue(item.title,state.language);
    detailContent.innerHTML='<div class="detail-sheet">'
      +'<div class="detail-panel__tool-top"><div class="detail-sheet__title-with-icon">'+buildTitleIconMarkup(item,'title-icon title-icon--detail')+'<div class="status-pill">'+escapeHtml(localization.getLocalizedValue(item.status,state.language))+'</div><div class="status-pill">'+escapeHtml(localization.getText(state.language,"sectionNames."+item.section))+'</div></div></div>'
      +previewMarkup
      +'<p class="detail-sheet__description">'+escapeHtml(localization.getLocalizedValue(item.description,state.language))+'</p>'
      +fileMarkup
      +'<div><h3>'+escapeHtml(localization.getText(state.language,"tagsTitle"))+'</h3><div class="detail-sheet__tags">'+tags+'</div></div>'
      +'<div><h3>'+escapeHtml(localization.getText(state.language,"notesTitle"))+'</h3><ul class="detail-sheet__list">'+details.map(function(line){return '<li>'+escapeHtml(line)+'</li>';}).join("")+'</ul></div>'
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
