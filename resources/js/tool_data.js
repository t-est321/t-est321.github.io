// Program records include one session-hidden Storage Manager entry; the reveal state is never persisted.
window.ToolHubData={
  sectionOrder:["programs"],
  // Featured cards are curated separately from user-selected favorites.
  featuredToolIds:["qr-scanner","zip-editor","ppl-accs","chess","cib-os","spectragrid","nes-code-editor","disk-generator","vector-strike"],
  // IDs used by legacy automatic favorite seeds; removed once during the v7 preference migration.
  favoriteRemovalToolIds:["qr-scanner","zip-editor","ppl-accs","chess","cib-os","spectragrid","nes-code-editor","disk-generator","vector-strike"],
  items:[
    {
      id:"qr-scanner",section:"programs",
      title:{en:"QR/Barcode Scanner",ru:"QR/Barcode Scanner"},
      description:{en:"A local-first QR and barcode scanner with broad 1D/2D format coverage, multiple decoding engines, diagnostics, scan history, and recovery tools.",ru:"Локальный сканер QR-кодов и штрихкодов с поддержкой множества 1D/2D-форматов, несколькими движками, диагностикой, историей и инструментами восстановления."},
      details:{en:["Scan QR and Micro QR, Data Matrix, Aztec, PDF417, standard retail/linear formats, and stacked Code 49, Code 16K, and Codablock F; Pharmacode is also supported.","Code 93 and Codabar are available through compatible optional engines; the in-house pipeline covers additional 1D and stacked formats.","Use the standalone page to scan codes and inspect damaged-code images."],ru:["Сканируйте QR и Micro QR, Data Matrix, Aztec, PDF417, стандартные линейные форматы, а также составные Code 49, Code 16K и Codablock F; поддерживается Pharmacode.","Code 93 и Codabar доступны через совместимые дополнительные движки; встроенный конвейер поддерживает и другие одномерные и составные форматы.","Отдельная страница подходит для сканирования и анализа повреждённых кодов."]},
      tags:["Scanner","QR","Barcode","Recovery","Offline","Security","Program"],
      filePath:window.ToolHubLinks.programs["qr-scanner"],previewImage:"resources/png/qr-scanner-1024x768.png?v=20260830-8.6.9",iconImage:"resources/icons/qr-scanner.svg",
      status:{en:"QR & barcode scanner",ru:"Сканер QR и штрихкодов"}
    },
    {
      id:"zip-editor",section:"programs",
      title:{en:"ZIP Editor",ru:"ZIP Editor"},
      description:{en:"Edit ZIP structures directly in the browser with inspection and rebuild support.",ru:"Редактируйте структуру ZIP прямо в браузере с возможностью проверки и пересборки."},
      details:{en:["Inspect and edit archive structures in the browser.","Apply changes and rebuild a ZIP file from the workspace.","Pairs with CCAP Archive for local archive workflows."],ru:["Проверяйте и редактируйте структуру архива в браузере.","Применяйте изменения и пересобирайте ZIP-файл.","Дополняет CCAP Archive в локальной работе с архивами."]},
      tags:["Archive","Storage","Compression","Offline","Program"],
      filePath:window.ToolHubLinks.programs["zip-editor"],previewImage:"resources/png/zip-editor-1024x768.png?v=20260830-8.6.9",iconImage:"resources/icons/zip-editor.svg",
      status:{en:"Archive editor",ru:"Редактор архивов"}
    },
    {
      id:"ccap-archive",section:"programs",
      title:{en:"CCAP Archive",ru:"CCAP Archive"},
      description:{en:"Custom Compressor Archive Program for creating and working with CCAP archives.",ru:"Custom Compressor Archive Program для создания архивов CCAP и работы с ними."},
      details:{en:["Open the CCAP archive workspace.","Choose archive, compression algorithm, and archive type options.","Pairs with ZIP Editor for archive-related tasks."],ru:["Откройте рабочее пространство архива CCAP.","Выбирайте тип архива и параметры алгоритма сжатия.","Дополняет ZIP Editor в задачах с архивами."]},
      tags:["Archive","Storage","Compression","Offline","Program"],
      filePath:window.ToolHubLinks.programs["ccap-archive"],previewImage:"resources/png/ccap-archive-1024x768.png?v=20260830-8.6.9",iconImage:"resources/icons/ccap-archive.svg",
      status:{en:"CCAP archive",ru:"Архив CCAP"}
    },
    {
      id:"chess",section:"programs",
      title:{en:"BoardCraft — Chess & Checkers 3D",ru:"BoardCraft — шахматы и шашки 3D"},
      description:{en:"A self-contained 3D chess and checkers game with a local AI engine, adjustable rules, clocks, analysis, and saved settings.",ru:"Самостоятельная 3D-игра в шахматы и шашки с локальным ИИ, настраиваемыми правилами, часами, анализом и сохранением настроек."},
      details:{en:["Play chess or checkers against BoardCraft AI or another local player.","Tune engine strength, clocks, board themes, lighting, piece styles, and dozens of live settings.","Review moves, use hints and analysis, and explore FEN/PGN and game statistics."],ru:["Играйте в шахматы или шашки против ИИ BoardCraft либо вдвоём на одном устройстве.","Настраивайте силу движка, часы, темы доски, освещение, фигуры и десятки параметров.","Просматривайте ходы, используйте подсказки и анализ, работайте с FEN/PGN и статистикой."]},
      tags:["Game","Chess","Checkers","Strategy","3D","AI","Offline","Program"],
      filePath:window.ToolHubLinks.programs["chess"],previewImage:"resources/png/chess-1024x768.png?v=20260830-8.6.9",iconImage:"resources/icons/chess.svg?v=20260830-boardcraft-icon1",
      status:{en:"BoardCraft · Chess & Checkers 3D",ru:"BoardCraft · шахматы и шашки 3D"}
    },
    {
      id:"challenge",section:"programs",
      title:{en:"Challenge",ru:"Challenge"},
      description:{en:"A bilingual brain-training game with 325 rounds, 46 rotating mini-game types, and ten difficulty tiers.",ru:"Двуязычная игра для тренировки ума: 325 раундов, 46 чередующихся типов мини-игр и десять уровней сложности."},
      details:{en:["Mix quick math, memory, reaction, logic, vocabulary, and quiz rounds.","Progress through 325 rounds and ten steadily rising difficulty tiers.","English and Russian interface, saved progress, attempt tracking, achievements, and statistics."],ru:["Чередуйте быстрый счёт, память, реакцию, логику, слова и викторины.","Пройдите 325 раундов с десятью постепенно растущими уровнями сложности.","Английский и русский интерфейс, сохранение прогресса, попытки, награды и статистика."]},
      tags:["Game","Puzzle","Brain Training","Learning","Offline","Program"],
      filePath:window.ToolHubLinks.programs["challenge"],previewImage:"resources/png/challenge-1024x768.png?v=20260830-8.6.9",iconImage:"resources/icons/challenge.svg",
      status:{en:"325-round challenge",ru:"Испытание на 325 раундов"}
    },
    {
      id:"code-analyser",section:"programs",
      title:{en:"Code Analyser",ru:"Анализатор кода"},
      description:{en:"A local-first, offline code workspace for seven languages, with syntax highlighting, static diagnostics, safe cleanup, and browser-based file storage.",ru:"Локальная автономная среда для семи языков: подсветка синтаксиса, статические проверки, безопасная очистка и хранение файлов в браузере."},
      details:{en:["Edit HTML, JavaScript, CSS, C, C++, Python, and Lua with syntax highlighting.","Run lightweight static checks, inspect issues, symbols, TODO notes, and a heuristic quality estimate.","Import and download files, save documents separately in IndexedDB, customize the editor, and preview restricted HTML/CSS.","English and Russian interface; source code is never executed or uploaded."],ru:["Редактируйте HTML, JavaScript, CSS, C, C++, Python и Lua с подсветкой синтаксиса.","Запускайте лёгкие статические проверки, изучайте проблемы, символы, TODO и эвристическую оценку качества.","Загружайте и скачивайте файлы, сохраняйте документы в IndexedDB, настраивайте редактор и просматривайте HTML/CSS в изолированной песочнице.","Интерфейс на русском и английском; исходный код не запускается и не отправляется на сервер."]},
      tags:["Developer","Code","Editor","Analysis","Offline","Security","Search","Program"],
      filePath:window.ToolHubLinks.programs["code-analyser"],previewImage:"resources/png/code-analyser-1024x768.png?v=20260830-8.6.9",iconImage:"resources/icons/code-analyser.svg",
      status:{en:"Offline code analysis",ru:"Анализ кода офлайн"}
    },
    {
      id:"ppl-accs",section:"programs",
      title:{en:"PPL Accs",ru:"PPL Accs"},
      description:{en:"A community statistics browser for PewPew Live. Search players by nickname or account ID, explore accounts, score records, levels, and speedruns, and compare player statistics.",ru:"Каталог статистики сообщества PewPew Live. Ищите игроков по нику или ID аккаунта, изучайте аккаунты, рекорды, уровни и спидраны, сравнивайте статистику."},
      details:{en:["Search players by nickname or account ID and browse player, account, record, and level tables.","Compare player statistics and inspect best-in-country and speedrun views.","Community data is fetched from the configured GitHub sources when online; datasets are not bundled with this page."],ru:["Ищите игроков по нику или ID и просматривайте таблицы игроков, аккаунтов, рекордов и уровней.","Сравнивайте статистику и открывайте подборки лучших игроков по странам и спидранам.","Данные сообщества загружаются из настроенных источников GitHub при наличии сети; таблицы не встроены в эту страницу."]},
      tags:["Leaderboard","Statistics","Data","Search","Program"],
      filePath:window.ToolHubLinks.programs["ppl-accs"],previewImage:"resources/png/ppl-accs-1024x768.png?v=20260830-8.6.9",iconImage:"resources/icons/ppl-accs.svg",
      status:{en:"PewPew Live player browser",ru:"Обозреватель игроков PewPew Live"}
    },
    {
      id:"nes-code-editor",section:"programs",
      title:{en:"NES Studio",ru:"NES Studio"},
      description:{en:"A local browser workspace for inspecting and editing NES ROMs, CHR tiles, palettes, RAM/VRAM, and audio-related state.",ru:"Локальная среда в браузере для просмотра и редактирования NES ROM, тайлов CHR, палитр, RAM/VRAM и параметров звука."},
      details:{en:["Inspect ROM headers, PRG/CHR regions, mapper information, vectors, and checksums.","Edit CHR graphics and palettes, import or export CHR/PNG data, and merge tile data with undo and redo.","Explore CPU/PPU memory, mapper startup, and audio controls; work stays in the browser until you export."],ru:["Проверяйте заголовки ROM, области PRG/CHR, информацию о маппере, векторы и контрольные суммы.","Редактируйте графику CHR и палитры, импортируйте или экспортируйте CHR/PNG и объединяйте тайлы с отменой и повтором.","Изучайте память CPU/PPU, запуск мапперов и настройки звука; данные остаются в браузере до экспорта."]},
      tags:["Developer","Editor","NES","ROM","Emulator","Pixel Art","Data","Hardware","Offline","Program"],
      filePath:window.ToolHubLinks.programs["nes-code-editor"],previewImage:"resources/png/nes-code-editor-1024x768.png?v=20260830-8.6.9",iconImage:"resources/icons/nes-code-editor.svg",
      status:{en:"NES ROM editor",ru:"Редактор NES ROM"}
    },
    {
      id:"spectragrid",section:"programs",
      title:{en:"SpectraGrid",ru:"SpectraGrid"},
      description:{en:"A browser-based virtual machine controlled by a colour-coded instruction grid. Build and run programs with 113 opcodes, including sine-wave SOUND and responsive millisecond PAUSE.",ru:"Виртуальная машина в браузере с цветной сеткой и 113 опкодами, включая синусоидальный SOUND и неблокирующую паузу PAUSE в миллисекундах."},
      details:{en:["Build programs by placing instructions in the grid, then run or step through them.","Use SOUND for a sine tone and PAUSE for a responsive millisecond delay.","Inspect text output, virtual-machine state, and the 1 KB RAM viewer; try the included audio-and-timing preset."],ru:["Создавайте программы в сетке и запускайте их или выполняйте пошагово.","Используйте SOUND для синусоидального тона и PAUSE для неблокирующей задержки в миллисекундах.","Просматривайте текстовый вывод, состояние VM и 1 КБ RAM; попробуйте встроенный аудиопример с паузой."]},
      tags:["Developer","Matrix","Code","Learning","Virtual Machine","Offline","Program"],
      filePath:window.ToolHubLinks.programs["spectragrid"],previewImage:"resources/png/spectragrid-1024x768.png?v=20260830-8.6.9",iconImage:"resources/icons/spectragrid.svg",
      status:{en:"Grid-based virtual machine",ru:"Виртуальная машина с сеткой"}
    },
    {
      id:"cib-os",section:"programs",
      title:{en:"CIB-OS",ru:"CIB-OS"},
      description:{en:"A retro CRT-style operating-system simulation with a live 3D scene, an optional settings-controlled maze game, interactive system controls, an editable USER workspace, telemetry, and exports.",ru:"Симуляция ретро-операционной системы в стиле CRT с 3D-сценой, необязательной игрой-лабиринтом, включаемой в настройках, системными элементами управления, редактируемым пространством USER, телеметрией и экспортом."},
      details:{en:["Explore a software-rendered 3D scene inside a simulated CRT computer.","Use the virtual file manager to create, edit, and delete USER files/folders; edit or delete Information files.","Unlock the optional 17×17 maze with boolean system.game=true in USER/Settings/settings.json; use WASD, arrow keys, or the on-screen controls. Its CPU/GPU load is simulated only.","Inspect system controls and telemetry, then export screenshots or virtual artifacts. Everything runs locally in your browser."],ru:["Изучайте программно отрисованную 3D-сцену внутри симулированного CRT-компьютера.","В виртуальном файловом менеджере создавайте, редактируйте и удаляйте файлы/папки USER; редактируйте или удаляйте Information-файлы.","Включите необязательный лабиринт 17×17 через boolean system.game=true в USER/Settings/settings.json; используйте WASD, стрелки или экранные кнопки. Нагрузка CPU/GPU игры только симулируется.","Проверяйте настройки и телеметрию, экспортируйте скриншоты и виртуальные артефакты; всё работает локально в браузере."]},
      tags:["Utility","Simulation","3D","Game","Maze","Offline","Program"],
      filePath:window.ToolHubLinks.programs["cib-os"],previewImage:"resources/png/cib-os-1024x768.png?v=20260830-8.6.9",iconImage:"resources/icons/cib-os.svg",
      status:{en:"Retro computer simulation",ru:"Симуляция ретрокомпьютера"}
    },
    {
      id:"disk-generator",section:"programs",
      title:{en:"DiskGenerator Studio Pro",ru:"DiskGenerator Studio Pro"},
      description:{en:"A local-first spiral optical-disk builder with folder-aware capacity, ECC Auto that resolves to the strongest fitting concrete mode, 14 concrete ECC modes, per-file automatic lossless compression, a physical raw-byte hex editor, searchable recovery Help, four interleave steps, a four-bank catalog for up to 1,023 entries, eight SMART counters, remap-preserving Delete/Clear Files and Format; Format clears files and recovery data while retaining every remap's logical target, assigned spare cell, replacement byte, and data-loss marker, so later writes to the same logical byte overwrite that same spare cell, plus AES-256-GCM, reversible XOR masks, and color or grayscale PNG export.",ru:"Локальный конструктор спиральных дисков с учётом вместимости папок, автоматическим выбором самого сильного подходящего режима ECC и 14 конкретными режимами ECC, автоматическим сжатием для каждого файла, редактором физических raw-байтов, подробной справкой по восстановлению, четырьмя шагами interleave и четырёхбанковым каталогом до 1023 записей, восемью счётчиками SMART, сохранением переназначений и байтов payload при Delete/Clear Files и Format; форматирование очищает файлы и данные восстановления, сохраняя логическую цель каждого переназначения, назначенную резервную ячейку, значение замены и отметку потери данных, чтобы последующая запись в тот же логический байт перезаписала ту же ячейку; AES-256-GCM, обратимая XOR-маска и цветной или чёрно-белый PNG-экспорт."},
      details:{en:["Build disk images from local files with ECC Auto (strongest fitting mode), 14 concrete ECC modes, 14 lossless compression engines, per-file Auto compression, and a raw physical-byte editor.","Choose one of four interleave steps; packed header byte 0x12 stores interleave, directory bank, and password/XOR mode.","Store up to 1,023 file and directory records across four catalog banks; directory records consume capacity, including empty directories and folders.","Import images from 0x07–0x67; new v8.5 images use extended packed-header selectors 0x68–0x77. ECC Auto resolves to a concrete selector stored in header byte 0x11.","ECC engines include detection-only parity, Hamming SECDED, BCH(255,239), weighted parity, Reed–Solomon RS(255,223), TMR, and newer correction modes; selector IDs follow the current menu order and are mapped from older images on read.","Turn the tail SMART remap table on or off independently of ECC. Current v3 images keep an eight-counter statistics extension (six U16 counters, including unrecoverable bytes, and two U32 totals) after the header. Delete and Clear Files preserve active remaps and their spare payload bytes. Format clears files and retained unallocated recovery data, but preserves every active remap record, its logical target, assigned spare cell, replacement byte, and data-loss status. Mappings detach from cleared files and reattach when a later write reuses the same logical byte, overwriting the same spare cell with its new encoded byte. Current remapped/damaged counters continue to reflect retained mappings; historical SMART counters remain. Clear SMART info resets the statistics extension only. Simulated sector failures can remap into the reserve with recovery and data-loss reporting; mapped logical bytes and their spare cells are highlighted red.","Save byte-preserving color or grayscale PNG images, choosing a 1×1–32×32 pixel scale per disk byte (subject to the reopenable image-size limit).","Optionally apply a reversible XOR byte mask to stored contents and relative file/folder paths; the mask is not encryption and is kept out of the BIN.","Optionally encrypt stored file contents with AES-256-GCM; password-protect waiting files in project backups.","Inspect and search physical offsets, stage byte patches, undo/redo, export a patched BIN, or apply only after strict header/ECC validation; unsafe patches remain exportable but do not replace the working disk. Open Help outside Settings for detailed byte-layout, encryption, and recovery guidance.","Import and export PNG disk images and raw data; audit and repair supported ECC errors. Non-fitting files remain in a visible queue, and CRC-32-checked project backups include that queue."],ru:["Создавайте образы из локальных файлов с ECC Auto (самый сильный режим, помещающийся на диск), 14 конкретными режимами ECC, 14 движками сжатия без потерь, автоматическим подбором кодека для каждого файла и редактором физических raw-байтов.","Выбирайте один из четырёх шагов interleave; packed-заголовок хранит в байте 0x12 interleave, банк каталога и режим пароль/XOR.","Храните до 1023 записей файлов и каталогов в четырёх банках; записи каталогов занимают место, включая пустые папки.","Импортируйте образы форматов 0x07–0x67; новые образы v8.5 используют расширенные селекторы packed-заголовка 0x68–0x77. ECC Auto разрешается в конкретный селектор, записанный в байт заголовка 0x11.","Движки ECC включают паритет для обнаружения ошибок, Hamming SECDED, BCH(255,239), weighted parity, Reed–Solomon RS(255,223), TMR и новые режимы коррекции; селекторы следуют текущему порядку меню, старые образы преобразуются при чтении.","Включайте или выключайте хвостовую таблицу переназначений SMART независимо от ECC. В текущих образах v3 после заголовка остаётся расширение восьми счётчиков (шесть U16, включая невосстановленные байты, и два итога U32). Delete и Clear Files сохраняют активные переназначения и байты payload в резерве. Format очищает файлы и сохранённые данные восстановления, но сохраняет каждую активную запись переназначения, её логическую цель, назначенную резервную ячейку, значение замены и статус потери данных. Записи отсоединяются от очищенных файлов и снова привязываются при последующей записи в тот же логический байт, перезаписывая ту же ячейку новым закодированным байтом. Текущие счётчики отражают сохранённые переназначения; исторические счётчики SMART остаются. Clear SMART сбрасывает только расширение статистики. Имитация отказа сектора может переназначить его в резерв с отчётом о восстановлении и потере данных; логические байты с переназначением и соответствующие ячейки резерва подсвечиваются красным.","Сохраняйте PNG в цвете или градациях серого и выбирайте масштаб ячейки байта от 1×1 до 32×32 пикселей (с ограничением размера для повторного открытия).","При необходимости применяйте обратимую XOR-маску к содержимому и относительным путям файлов/папок; это не шифрование, маска не записывается в BIN.","При необходимости шифруйте содержимое файлов через AES-256-GCM; ожидающие файлы в резервных копиях проекта также защищаются паролем.","Откройте подробную Help вне Settings: она объясняет байтовую раскладку, шифрование, ECC и восстановление данных.","Ищите физические смещения, поэтапно правьте байты, используйте undo/redo, экспортируйте patched BIN или применяйте патчи только после строгой проверки заголовка и ECC; рискованные данные можно сохранить отдельно без замены рабочей копии.","Импортируйте и экспортируйте PNG-образы и сырые данные; проверяйте и исправляйте поддерживаемые ошибки ECC. Не помещающиеся файлы остаются в очереди; резервные копии с CRC-32 включают очередь."]},
      tags:["Disk","Disk Image","PNG","Pixel Art","ECC","Interleave","Integrity","Compression","Storage","Encryption","XOR","Offline","Simulation","Program"],
      filePath:window.ToolHubLinks.programs["disk-generator"],previewImage:"resources/png/diskgenerator-1024x768.png?v=20260830-8.6.9",iconImage:"resources/icons/diskgenerator.svg",
      status:{en:"Optical disk builder & ECC audit",ru:"Конструктор дисков и аудит ECC"}
    },
    {
      id:"storage-manager",section:"programs",
      title:{en:"Storage Manager",ru:"Менеджер хранилища"},
      description:{en:"Inspect and manage this site’s origin-scoped localStorage, cookies, IndexedDB, and Cache Storage with search, import/export, and safety controls.",ru:"Просматривайте и управляйте localStorage, cookie, IndexedDB и Cache Storage текущего сайта в этом браузере с поиском, импортом/экспортом и защитными подтверждениями."},
      details:{en:["Search and inspect storage areas available to this site’s origin in the current browser.","Review, import, and export stored data with safety controls for destructive actions.","Storage operations run locally in this browser; review each item before changing or deleting it."],ru:["Ищите и просматривайте области хранения, доступные источнику этого сайта в браузере.","Проверяйте, импортируйте и экспортируйте данные; опасные действия защищены подтверждениями.","Операции выполняются локально в этом браузере; перед изменением или удалением просматривайте выбранные записи."]},
      tags:["Storage","Data","Search","Utility","Privacy","Offline","Program"],
      filePath:window.ToolHubLinks.programs["storage-manager"],previewImage:"resources/png/storage-manager-1024x768.png?v=20260830-8.6.9",iconImage:"resources/icons/storage-manager.svg",
      status:{en:"Browser storage tools",ru:"Инструменты хранилища браузера"}
    },
    {
      id:"extreme-encoder",section:"programs",
      title:{en:"Extreme Encoder",ru:"Extreme Encoder"},
      description:{en:"Encode, decode, and inspect text with a broad set of classic, modern, and experimental transformations in one browser workspace.",ru:"Кодируйте, декодируйте и анализируйте текст с помощью набора классических, современных и экспериментальных преобразований в браузере."},
      details:{en:["Run text encoders and decoders in a single local workspace.","Inspect transformations and compare input and output while experimenting.","The page performs its text operations in the browser and does not require a processing server."],ru:["Используйте кодировщики и декодировщики текста в одном локальном рабочем пространстве.","Проверяйте преобразования и сравнивайте входной и выходной текст.","Обработка выполняется в браузере; сервер для преобразования текста не требуется."]},
      tags:["Encoding","Text","Developer","Utility","Offline","Program"],
      filePath:window.ToolHubLinks.programs["extreme-encoder"],previewImage:"resources/png/extreme-encoder-1024x768.png?v=20260830-8.6.9",iconImage:"resources/icons/extreme-encoder.svg",
      status:{en:"Text encoding workspace",ru:"Рабочее место для кодирования текста"}
    },
    {
      id:"game-of-life",section:"programs",
      title:{en:"Game of Life",ru:"Игра «Жизнь»"},
      description:{en:"Explore Conway’s cellular automaton with an editable grid, built-in patterns, custom rules, simulation controls, and JSON or PNG export.",ru:"Изучайте клеточный автомат Конвея: редактируемая сетка, встроенные шаблоны, собственные правила, управление симуляцией и экспорт JSON или PNG."},
      details:{en:["Draw on the grid, load built-in patterns, and control simulation speed.","Create custom birth/survival rules and explore cellular-automaton behaviour.","Export the board as JSON or PNG; the simulation runs locally in the browser."],ru:["Рисуйте на сетке, загружайте встроенные шаблоны и управляйте скоростью симуляции.","Создавайте правила рождения и выживания и изучайте поведение клеточного автомата.","Экспортируйте поле в JSON или PNG; симуляция работает локально в браузере."]},
      tags:["Game","Simulation","Cellular Automaton","Puzzle","Learning","Offline","Program"],
      filePath:window.ToolHubLinks.programs["game-of-life"],previewImage:"resources/png/game-of-life-1024x768.png?v=20260830-8.6.9",iconImage:"resources/icons/game-of-life.svg",
      status:{en:"Cellular automaton",ru:"Клеточный автомат"}
    },
    {
      id:"glsl-runner",section:"programs",
      title:{en:"GLSL Runner Pro",ru:"GLSL Runner Pro"},
      description:{en:"Write and run GLSL shaders with a live WebGL preview, starter examples, render controls, screenshots, and recording tools.",ru:"Создавайте и запускайте GLSL-шейдеры с живым предпросмотром WebGL, примерами, настройками рендеринга, снимками и записью."},
      details:{en:["Edit GLSL source and see changes in a live WebGL preview.","Start from built-in examples and adjust rendering controls.","Capture screenshots or record the output; shader work stays in the browser until exported."],ru:["Редактируйте GLSL-код и сразу смотрите результат в WebGL-предпросмотре.","Начинайте со встроенных примеров и настраивайте параметры рендеринга.","Снимайте скриншоты и записывайте результат; код и визуализация остаются в браузере до экспорта."]},
      tags:["Developer","Code","Graphics","Shader","GLSL","WebGL","Offline","Program"],
      filePath:window.ToolHubLinks.programs["glsl-runner"],previewImage:"resources/png/glsl-runner-1024x768.png?v=20260830-8.6.9",iconImage:"resources/icons/glsl-runner.svg",
      status:{en:"WebGL shader workspace",ru:"Рабочее место для шейдеров WebGL"}
    },
    {
      id:"vector-strike",section:"programs",
      title:{en:"Vector Strike",ru:"Vector Strike"},
      description:{en:"A neon twin-stick arena shooter with unlockable ships, local high scores, custom levels, and three boss encounters.",ru:"Неоновый twin-stick шутер на арене: открываемые корабли, локальные рекорды, пользовательские уровни и три босса."},
      details:{en:["Fly and fight through a neon vector arena using keyboard or touch controls.","Choose from multiple protocols and unlockable ships, then take on three boss encounters.","Custom levels, a hangar shop, and high scores are stored locally by the game."],ru:["Сражайтесь на неоновой векторной арене с клавиатуры или сенсорным управлением.","Выбирайте протоколы и открываемые корабли, встречайтесь с тремя боссами.","Пользовательские уровни, ангар и рекорды сохраняются игрой локально."]},
      tags:["Game","Shooter","Arcade","Action","Program"],
      filePath:window.ToolHubLinks.programs["vector-strike"],previewImage:"resources/png/vector-strike-1024x768.png?v=20260830-8.6.9",iconImage:"resources/icons/vector-strike.svg",
      status:{en:"Neon arena shooter",ru:"Неоновый арена-шутер"}
    },
    {
      id:"raytrace-3d",section:"programs",themeColor:"#28d7f2",
      title:{en:"3D Ray Tracing Physics Engine",ru:"3D-движок трассировки лучей"},
      description:{en:"A local 3D ray-traced playground with a walkable scene, lightweight object physics, rendering controls and a scriptable scene API.",ru:"Локальная 3D-сцена с трассировкой лучей, перемещением по миру, упрощённой физикой объектов, настройками рендеринга и API для сценариев."},
      information:{en:["Explore a real-time WebGL scene using keyboard, pointer, touch joystick and on-screen actions.","Tune reflections, shadows, sky, atmosphere, ray distance and render quality; save or restore the scene in this browser.","The API editor executes JavaScript in this page context. Run only code you trust; it is not a sandbox.","Object physics and collisions are a lightweight simulation, not a general-purpose physics engine."],ru:["Исследуйте сцену WebGL с клавиатуры, указателя, сенсорного джойстика и экранных кнопок.","Настраивайте отражения, тени, небо, атмосферу, дальность лучей и качество; сцена сохраняется и загружается в этом браузере.","Редактор API запускает JavaScript в контексте этой страницы. Выполняйте только доверенный код: песочницы нет.","Физика объектов и столкновения упрощены и не являются универсальным физическим движком."]},
      tags:["3D","Simulation","Physics","Graphics","Developer","Offline","Program"],
      filePath:window.ToolHubLinks.programs["raytrace-3d"],previewImage:"resources/png/3d-raytrace-1024x768.png?v=20260830-8.6.9",iconImage:"resources/icons/3d-raytrace.svg?v=20260830-2",
      status:{en:"Realtime ray-traced sandbox",ru:"Интерактивная сцена с трассировкой лучей"}
    },
    {
      id:"scene-path-tracer",section:"programs",themeColor:"#3b82f6",
      title:{en:"3D Studio & Path Tracer",ru:"3D Studio и трассировщик путей"},
      description:{en:"A browser-based 3D scene editor with ten primitive types, material controls, presets and a progressive WebGL2 path-tracing preview.",ru:"3D-редактор в браузере: десять типов объектов, материалы, готовые сцены и прогрессивный предпросмотр с трассировкой путей WebGL2."},
      information:{en:["Start from Cornell, Studio or Optics; add, select, transform and delete scene objects.","Adjust materials, color, roughness, light bounces, denoising and render quality.","Drag to orbit, use the wheel or pinch to zoom, and use the inspector for precise coordinates.","Path tracing requires WebGL2; GPU speed and float-rendering support vary by device."],ru:["Начните с Cornell, Studio или Optics; добавляйте, выбирайте, перемещайте и удаляйте объекты.","Настраивайте материалы, цвет, шероховатость, отражения света, шумоподавление и качество рендера.","Перетаскивайте сцену для вращения, используйте колесо или pinch для масштабирования, а инспектор — для точных координат.","Для трассировки требуется WebGL2; скорость GPU и поддержка float-рендеринга зависят от устройства."]},
      tags:["3D","Graphics","Developer","WebGL","Simulation","Offline","Program"],
      filePath:window.ToolHubLinks.programs["scene-path-tracer"],previewImage:"resources/png/3d-studio-path-tracer-1024x768.png?v=20260830-8.6.9",iconImage:"resources/icons/3d-studio.svg?v=20260830-2",
      status:{en:"Progressive WebGL2 path tracer",ru:"Прогрессивная трассировка WebGL2"}
    },
    {
      id:"json-data-compressor",section:"programs",themeColor:"#a78bfa",
      title:{en:"JSON Data Compressor",ru:"Компрессор JSON-данных"},
      description:{en:"Validate JSON and compare compact local compression modes, with file import, restoration, byte statistics, clipboard output and downloads.",ru:"Проверяйте JSON и сравнивайте компактные режимы локального сжатия; доступны импорт файлов, восстановление, статистика байтов, копирование и загрузка."},
      information:{en:["Accept JSON arrays and objects, with validation messages and a ready-to-use sample.","Try the built-in LZW and dense bitstream formats; the best-fitting format is selected for compression.","Compressed .lzw data is a tool-specific format, not a ZIP archive. Keep the original if data matters.","Text and files are processed locally in the browser; compression ratio depends on the input."],ru:["Работайте с массивами и объектами JSON; доступны сообщения проверки и готовый пример.","Используйте встроенные LZW и плотный битовый формат: для сжатия выбирается наиболее компактный вариант.","Сжатый .lzw — специальный формат этой программы, а не ZIP-архив. Сохраняйте оригинал, если данные важны.","Текст и файлы обрабатываются локально; степень сжатия зависит от содержимого."]},
      tags:["Developer","JSON","Data","Compression","Utility","Offline","Program"],
      filePath:window.ToolHubLinks.programs["json-data-compressor"],previewImage:"resources/png/json-data-compressor-1024x768.png?v=20260830-8.6.9",iconImage:"resources/icons/json-compressor.svg?v=20260830-2",
      status:{en:"JSON validation & compression",ru:"Проверка и сжатие JSON"}
    },
    {
      id:"button-studio",section:"programs",themeColor:"#f59e0b",
      title:{en:"Button Studio Pro",ru:"Button Studio Pro"},
      description:{en:"A detailed visual button designer with live preview, palettes, animation and interaction controls, reusable presets and exportable CSS.",ru:"Подробный визуальный конструктор кнопок с живым предпросмотром, палитрами, настройками анимации и взаимодействий, пресетами и экспортом CSS."},
      information:{en:["Customize typography, layout, colors, gradients, borders, shadows, hover and focus states.","Preview responsive variants and copy generated CSS/HTML or download designs.","Save, rename, import and export design collections in local browser storage.","Imported CSS is intended for design preview; review generated code before using it in a production site."],ru:["Настраивайте типографику, размеры, цвета, градиенты, рамки, тени, состояния наведения и фокуса.","Просматривайте варианты в предпросмотре, копируйте CSS/HTML или скачивайте дизайн.","Сохраняйте, переименовывайте, импортируйте и экспортируйте коллекции в локальном хранилище браузера.","Импортированный CSS предназначен для предпросмотра; перед использованием в проекте проверяйте код."]},
      tags:["Design","Graphics","CSS","Editor","Developer","Program"],
      filePath:window.ToolHubLinks.programs["button-studio"],previewImage:"resources/png/button-studio-1024x768.png?v=20260830-8.6.9",iconImage:"resources/icons/button-studio.svg?v=20260830-2",
      status:{en:"Live button & CSS designer",ru:"Конструктор кнопок и CSS"}
    },
    {
      id:"custom-hash-designer",section:"programs",themeColor:"#34d399",
      title:{en:"Custom Hash Engine Designer",ru:"Конструктор хеш-движка"},
      description:{en:"An experimental configurable hash/checksum pipeline for learning, profile design, avalanche analysis and performance comparisons.",ru:"Экспериментальный настраиваемый конвейер хеша и контрольной суммы для обучения, создания профилей, анализа лавинного эффекта и сравнения скорости."},
      information:{en:["Adjust bit width, polynomial, initialization, reflection, mixing, padding and output transforms.","Inspect traces, run avalanche experiments and benchmark configuration variants.","Import or export engine profiles as JSON files.","This experimental engine is not a cryptographic hash. Do not use it for password storage, signatures or security decisions."],ru:["Настраивайте ширину, полином, инициализацию, отражение, смешивание, дополнение и финальные преобразования.","Изучайте трассировки, запускайте лавинный анализ и сравнивайте производительность вариантов.","Импортируйте и экспортируйте профили движка в JSON.","Экспериментальный алгоритм не является криптографическим хешем. Не используйте его для паролей, подписей или решений о безопасности."]},
      tags:["Developer","Hash","Checksum","Analysis","Learning","Offline","Program"],
      filePath:window.ToolHubLinks.programs["custom-hash-designer"],previewImage:"resources/png/custom-hash-designer-1024x768.png?v=20260830-8.6.9",iconImage:"resources/icons/custom-hash.svg?v=20260830-2",
      status:{en:"Experimental hash lab",ru:"Экспериментальная лаборатория хешей"}
    },
    {
      id:"glitch-sfx",section:"programs",themeColor:"#ff0055",
      title:{en:"GLITCH // SFX GENERATOR",ru:"GLITCH // SFX GENERATOR"},
      description:{en:"A browser-based sound-effects laboratory for glitch, retro-game, 8-bit and corrupted-video sounds, with an editable synth and WAV export.",ru:"Лаборатория звуковых эффектов в браузере: glitch, ретро-игры, 8-bit и испорченное видео; есть синтезатор и экспорт WAV."},
      information:{en:["Shape oscillator, pitch, noise, filtering, modulation, timing and glitch effects.","Preview waveforms, play generated sounds, randomize or mutate settings.","Import and export .GSFX presets, then render a local .WAV file.","Audio starts only after a user gesture; sound quality and playback depend on the device and browser."],ru:["Настраивайте осциллятор, высоту тона, шум, фильтры, модуляцию, тайминг и glitch-эффекты.","Просматривайте волну, слушайте звук, случайно меняйте или мутируйте параметры.","Импортируйте и экспортируйте пресеты .GSFX, затем создавайте локальный файл .WAV.","Звук запускается после действия пользователя; качество зависит от устройства и браузера."]},
      tags:["Audio","Sound","Generator","Creative","Offline","Program"],
      filePath:window.ToolHubLinks.programs["glitch-sfx"],previewImage:"resources/png/glitch-sfx-1024x768.png?v=20260830-8.6.9",iconImage:"resources/icons/glitch-sfx.svg?v=20260830-2",
      status:{en:"Procedural audio generator",ru:"Генератор процедурного аудио"}
    },
    {
      id:"crc-checksum",section:"programs",themeColor:"#10b981",
      title:{en:"CRC & Checksum Toolkit",ru:"Инструменты CRC и контрольных сумм"},
      description:{en:"Generate CRCs and fast non-cryptographic checksums or hashes, with a limited educational recovery solver for short inputs.",ru:"Вычисляйте CRC, быстрые некриптографические контрольные суммы и хеши; есть ограниченный учебный подбор коротких входных данных."},
      information:{en:["Choose from CRC-4 through CRC-64 variants, checksums and fast hash algorithms.","Generate a fixed-width hexadecimal result from text or explore a short-message recovery experiment.","CRC and fast hashes can detect some accidental changes but do not authenticate data.","Recovery is limited and may be ambiguous; a matching checksum does not prove the original message."],ru:["Выбирайте варианты CRC от 4 до 64 бит, контрольные суммы и быстрые хеш-алгоритмы.","Получайте результат фиксированной шестнадцатеричной ширины или изучайте подбор короткого сообщения.","CRC и быстрые хеши помогают обнаружить некоторые случайные изменения, но не подтверждают подлинность.","Подбор ограничен и может быть неоднозначным; совпавшая сумма не доказывает исходное сообщение."]},
      tags:["Checksum","Hash","Data","Developer","Recovery","Offline","Program"],
      filePath:window.ToolHubLinks.programs["crc-checksum"],previewImage:"resources/png/crc-checksum-1024x768.png?v=20260830-8.6.9",iconImage:"resources/icons/crc-checksum.svg?v=20260830-2",
      status:{en:"CRC & checksum workbench",ru:"Рабочее место CRC и сумм"}
    },
    {
      id:"kairox-78",section:"programs",themeColor:"#6366f1",
      title:{en:"Kairox-78 Cipher Engine",ru:"Шифратор Kairox-78"},
      description:{en:"An educational Base-78 cipher and binary-diagnostics experiment with round-trip checks and optional local key persistence.",ru:"Учебный эксперимент с шифром Base-78 и двоичной диагностикой, проверкой обратного преобразования и необязательным локальным сохранением ключей."},
      information:{en:["Encode and decode text with a custom 78-symbol alphabet and optional XOR mask.","Inspect frame bytes, size statistics and integrity-check behavior.","Generate passphrases, salts and masks; browser storage can keep credentials if explicitly enabled.","Important: this custom design is not secure encryption and has no security review. Never use it for secrets or real protection."],ru:["Кодируйте и декодируйте текст собственным алфавитом из 78 символов с необязательной XOR-маской.","Изучайте байты фрейма, статистику размера и работу проверки целостности.","Создавайте парольные фразы, salt и маски; при явном включении данные могут сохраняться в браузере.","Важно: схема не является надёжным шифрованием и не проходила аудит. Не используйте её для секретов или защиты данных."]},
      tags:["Learning","Cipher","Encoding","Developer","Offline","Program"],
      filePath:window.ToolHubLinks.programs["kairox-78"],previewImage:"resources/png/kairox-78-1024x768.png?v=20260830-8.6.9",iconImage:"resources/icons/kairox78.svg?v=20260830-2",
      status:{en:"Educational cipher experiment",ru:"Учебный эксперимент с шифром"}
    },
    {
      id:"crypto-vault",section:"programs",themeColor:"#fbbf24",
      title:{en:"Crypto Vault Ultimate Pro",ru:"Crypto Vault Ultimate Pro"},
      description:{en:"A local encrypted-notes workspace with search, Markdown preview, attachments, lock controls and portable backup files.",ru:"Локальные зашифрованные заметки с поиском, предпросмотром Markdown, вложениями, блокировкой и переносимыми резервными копиями."},
      information:{en:["Notes are stored in this browser's IndexedDB and encrypted by the page before saving.","The initial PIN is 0000 in the supplied app: change it immediately and keep a separate backup.","The app uses browser cryptography, but a weak PIN, compromised device or browser-profile access can expose data.","Portable backups should be kept somewhere safe; deleting site data can remove the local vault."],ru:["Заметки хранятся в IndexedDB этого браузера и шифруются страницей перед сохранением.","В исходной программе начальный PIN — 0000: сразу измените его и сохраните отдельную резервную копию.","Используется криптография браузера, но слабый PIN, заражённое устройство или доступ к профилю браузера могут раскрыть данные.","Храните резервные копии отдельно; очистка данных сайта может удалить локальное хранилище заметок."]},
      tags:["Privacy","Notes","Encryption","Storage","Utility","Offline","Program"],
      filePath:window.ToolHubLinks.programs["crypto-vault"],previewImage:"resources/png/crypto-vault-1024x768.png?v=20260830-8.6.9",iconImage:"resources/icons/crypto-vault.svg?v=20260830-2",
      status:{en:"Encrypted local notes",ru:"Локальные зашифрованные заметки"}
    },
    {
      id:"pixel-art-studio",section:"programs",themeColor:"#62a8ff",
      title:{en:"Pixel Art Studio",ru:"Pixel Art Studio"},
      description:{en:"A compact pixel-art editor with selectable tools, a curated palette, history, portable project files, PNG conversion and local browser saves.",ru:"Компактный редактор пиксельной графики: инструменты рисования, палитра, история, переносимые проекты, преобразование PNG и локальные сохранения."},
      information:{en:["Create grids from 2×2 to 50×50, paint, fill, sample colors and draw rectangles.","Undo or redo edits, zoom the canvas, toggle the grid and inspect image statistics.","Import or export .pixel projects and PNG images; PNG colors are mapped to the built-in palette.","Artwork is stored locally in this browser; export a project file for a portable backup."],ru:["Создавайте сетки от 2×2 до 50×50, рисуйте, заливайте, выбирайте цвет и строьте прямоугольники.","Отменяйте и повторяйте действия, меняйте масштаб, включайте сетку и проверяйте статистику.","Импортируйте и экспортируйте проекты .pixel и PNG; цвета PNG сопоставляются встроенной палитре.","Работы хранятся локально в браузере; для переноса экспортируйте файл проекта."]},
      tags:["Art","Pixel Art","Graphics","Editor","Game","Offline","Program"],
      filePath:window.ToolHubLinks.programs["pixel-art-studio"],previewImage:"resources/png/pixel-art-studio-1024x768.png?v=20260830-8.6.9",iconImage:"resources/icons/pixel-art.svg?v=20260830-2",
      status:{en:"Local pixel-art editor",ru:"Локальный редактор пиксель-арта"}
    }
  ]
};
// Each program owns an array of tags; this derived reverse index maps each tag to every program using it.
// The two directions form a many-to-many relation and stay synchronized when catalog records change.
(function(){
  var data=window.ToolHubData,assignments=Object.create(null);
  data.items.filter(function(item){return item.section==="programs";}).forEach(function(item){
    Array.from(new Set(Array.isArray(item.tags)?item.tags:[])).forEach(function(tag){
      if(!assignments[tag])assignments[tag]=[];
      assignments[tag].push(item.id);
    });
  });
  (data.featuredToolIds||[]).forEach(function(id){
    if(data.items.some(function(item){return item.section==="programs"&&item.id===id;})){
      if(!assignments.Featured)assignments.Featured=[];
      if(!assignments.Featured.includes(id))assignments.Featured.push(id);
    }
  });
  data.tags=Object.keys(assignments).sort();
  data.tagProgramIds=Object.freeze(Object.fromEntries(Object.keys(assignments).sort().map(function(tag){
    return [tag,Object.freeze(assignments[tag].slice())];
  })));
})();
