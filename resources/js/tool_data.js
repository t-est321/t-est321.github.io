// Size Hub catalog: only the three requested applications.
window.ToolHubData={
  sectionOrder:["programs"],
  featuredToolIds:["qr-scanner","zip-editor"],
  tags:["Scanner","QR","Barcode","Recovery","Archive","Storage","Program"],
  items:[
    {
      id:"qr-scanner",section:"programs",
      title:{en:"QR Scanner",ru:"QR Scanner"},
      description:{en:"A local-first QR and barcode scanner with multi-engine decoding, diagnostics, scan history, and recovery tools.",ru:"Локальный сканер QR-кодов и штрихкодов с несколькими движками распознавания, диагностикой, историей сканирования и инструментами восстановления."},
      details:{en:["Scan QR, Micro QR, Data Matrix, Aztec, PDF417, and 1D formats.","Includes a recovery workspace, optional scanning engines, history, and diagnostics.","Use the standalone page to scan codes and inspect damaged-code images."],ru:["Сканируйте QR, Micro QR, Data Matrix, Aztec, PDF417 и одномерные форматы.","Есть рабочее пространство восстановления, дополнительные движки, история и диагностика.","Отдельная страница подходит для сканирования и анализа повреждённых кодов."]},
      tags:["Scanner","QR","Barcode","Recovery","Program"],
      filePath:window.ToolHubLinks.programs["qr-scanner"],previewImage:"resources/png/qr-scanner-1024x768.png",iconImage:"resources/icons/qr-scanner.svg",
      status:{en:"QR & barcode scanner",ru:"Сканер QR и штрихкодов"}
    },
    {
      id:"zip-editor",section:"programs",
      title:{en:"ZIP Editor",ru:"ZIP Editor"},
      description:{en:"Edit ZIP structures directly in the browser with inspection and rebuild support.",ru:"Редактируйте структуру ZIP прямо в браузере с возможностью проверки и пересборки."},
      details:{en:["Inspect and edit archive structures in the browser.","Apply changes and rebuild a ZIP file from the workspace.","Pairs with CCAP Archive for local archive workflows."],ru:["Проверяйте и редактируйте структуру архива в браузере.","Применяйте изменения и пересобирайте ZIP-файл.","Дополняет CCAP Archive в локальной работе с архивами."]},
      tags:["Archive","Storage","Program"],
      filePath:window.ToolHubLinks.programs["zip-editor"],previewImage:"resources/png/zip-editor-1024x768.png",iconImage:"resources/icons/zip-editor.svg",
      status:{en:"Archive editor",ru:"Редактор архивов"}
    },
    {
      id:"ccap-archive",section:"programs",
      title:{en:"CCAP Archive",ru:"CCAP Archive"},
      description:{en:"Custom Compressor Archive Program for creating and working with CCAP archives.",ru:"Custom Compressor Archive Program для создания архивов CCAP и работы с ними."},
      details:{en:["Open the CCAP archive workspace.","Choose archive, compression algorithm, and archive type options.","Pairs with ZIP Editor for archive-related tasks."],ru:["Откройте рабочее пространство архива CCAP.","Выбирайте тип архива и параметры алгоритма сжатия.","Дополняет ZIP Editor в задачах с архивами."]},
      tags:["Archive","Storage","Program"],
      filePath:window.ToolHubLinks.programs["ccap-archive"],previewImage:"resources/png/ccap-archive-1024x768.png",iconImage:"resources/icons/ccap-archive.svg",
      status:{en:"CCAP archive",ru:"Архив CCAP"}
    }
  ]
};
