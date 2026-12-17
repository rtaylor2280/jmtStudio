const { contextBridge, ipcRenderer } = require('electron');

// Every call to the main process reports its start and end to the renderer's watchers, so a click
// that leaves Studio waiting on its back end can be covered by the wait (B-779).
let _ipcSeq = 0;
const _ipcWatchers = [];
function _ipcTell(ev) { for (const w of _ipcWatchers) { try { w(ev); } catch {} } }
function invoke(channel, ...args) {
  const id = ++_ipcSeq;
  _ipcTell({ id, channel, phase: 'start' });
  const p = ipcRenderer.invoke(channel, ...args);
  const end = () => _ipcTell({ id, channel, phase: 'end' });
  p.then(end, end);
  return p;
}

contextBridge.exposeInMainWorld('electronAPI', {

  // THE PLATFORM, AS A VALUE RATHER THAN A CALL. [B-254] It never changes, so an IPC round
  // trip would buy nothing and force every caller to be async. 'win32' | 'darwin' | 'linux'.
  // NOT navigator.platform or a userAgent sniff - those describe the Chromium build and are
  // spoofable and deprecated. This is the real process.
  platform: process.platform,

  // ── File operations ──────────────────────────────────
  openFile:      ()                     => invoke('dialog:open'),
  readFile:      (filePath)             => invoke('file:read', filePath),
  saveFile:      (filePath, content)    => invoke('file:save', { filePath, content }),
  saveAs:        (defaultName, content) => invoke('dialog:saveAs', { defaultName, content }),
  getSavePath:   (defaultName)          => invoke('dialog:getSavePath', { defaultName }),
  getLastFile:    ()                     => invoke('store:getLastFile'),
  setLastFile:    (filePath)             => invoke('store:setLastFile', filePath),
  clearLastFile:  ()                     => invoke('store:clearLastFile'),
  getRecentFiles:    ()           => invoke('store:getRecentFiles'),
  removeRecentFile:  (filePath)  => invoke('store:removeRecentFile', filePath),
  getSetting: (key, def)         => invoke('store:getSetting', key, def),
  setSetting: (key, value)       => invoke('store:setSetting', key, value),
  dataRailStatus: ()             => invoke('dataRail:status'),
  dataRailCheck: ()              => invoke('dataRail:check'),
  readDefaultTemplate: ()        => invoke('template:readDefault'),
  resetDefaultTemplate: ()       => invoke('template:resetDefault'),
  getTemplateStatus: ()          => invoke('template:getStatus'),
  importTemplate: ()             => invoke('template:import'),

  // ── Style Library ──────────────────────────────────────
  stylesFileExists: ()          => invoke('styles:exists'),
  getStylesPath:    ()          => invoke('styles:getPath'),
  importStylesFile: ()          => invoke('styles:import'),
  deleteStylesFile: ()          => invoke('styles:delete'),
  readStylesFile:   ()          => invoke('styles:read'),
  writeStylesFile:  (content)   => invoke('styles:write', content),
  exportStylesFile: ()          => invoke('styles:export'),
  replaceStylesFile:()          => invoke('styles:replace'),
  getFavorites:      ()                        => invoke('favorites:get'),
  addFavorite:       (filePath)                => invoke('favorites:add', filePath),
  removeFavorite:    (filePath)                => invoke('favorites:remove', filePath),
  reorderFavorites:  (orderedPaths)            => invoke('favorites:reorder', orderedPaths),
  setTitle:      (title)                => ipcRenderer.send('title:set', title),

  // ── Toolchain ────────────────────────────────────────
  initToolchain: ()              => invoke('toolchain:initialize'),
  compile: (configContent, fqbn, buildOptions) =>
    invoke('toolchain:compile', { configContent, fqbn, buildOptions }),
  benchCompile: (configContent, fqbn, buildOptions, optList) =>
    invoke('toolchain:benchCompile', { configContent, fqbn, buildOptions, optList }),
  // sourceDir = WHERE THIS BUILD IS: build-output after a compile, the cache entry after a hit.
  // The flash reads the .elf from there instead of assuming build-output holds it. (B-216)
  flash:   (port, fqbn, expectedSN, sourceDir, record) => invoke('toolchain:flash', { port, fqbn, expectedSN, sourceDir, record }),
  getToolStatus:  ()             => invoke('toolchain:getStatus'),
  abortCompile:   ()             => invoke('toolchain:abort'),
  getAppVersion:      ()         => invoke('app:getVersion'),
  isDevMode:          ()         => invoke('app:isDevMode'),
  getArduinoDataPath: ()         => invoke('app:getArduinoDataPath'),
  // Read-only. Returns { hit, buildDir, metadata, configHash, buildPkgHash, configId }.
  checkCache: (configContent, fqbn, usb, configId) =>
    invoke('cache:check', { configContent, fqbn, usb, configId }),
  adoptCache: (configHash, buildPkgHash, configId) =>
    invoke('cache:adopt', { configHash, buildPkgHash, configId }),
  claimCache: (configContent, fqbn, usb, configId) =>
    invoke('cache:claim', { configContent, fqbn, usb, configId }),
  getCacheSize:    () => invoke('cache:getSize'),
  clearBuilds:     () => invoke('cache:clearBuilds'),
  resetWorkspace:  () => invoke('cache:resetWorkspace'),
  // Reset Build Space. Survey first so the confirm can state what will actually
  // happen this time, then reset. Two calls on purpose: the modal has to be able
  // to say "only working files" or "also build tools you are not using" without
  // the caller guessing which.
  surveyBuildSpace: () => invoke('space:survey'),
  resetBuildSpace:  () => invoke('space:reset'),
  getDataSize:     () => invoke('cache:getDataSize'),

  // ── Port detection ───────────────────────────────────
  listPorts:          () => invoke('ports:list'),
  listPortsRaw:       () => invoke('ports:listRaw'),
  getRecommendedPort: () => invoke('ports:getRecommended'),
  setPortPolling: (enabled) => ipcRenderer.send('ports:setPolling', enabled),
  // [B-664] Is there a card SD Export can write to? Pushed on change; asked fresh at a click.
  getCardPresence: (opts) => invoke('cards:presence', opts || {}),
  onIpcActivity: (cb) => { _ipcWatchers.push(cb); },
  onPickerState: (cb) => {
    const handler = (_e, state) => cb(state);
    ipcRenderer.on('picker:state', handler);
    return () => ipcRenderer.removeListener('picker:state', handler);
  },
  onCardsChanged: (cb) => {
    const handler = (_e, state) => cb(state);
    ipcRenderer.on('cards:changed', handler);
    return () => ipcRenderer.removeListener('cards:changed', handler);
  },
  onPortsChanged: (cb) => {
    const handler = () => cb();
    ipcRenderer.on('ports:changed', handler);
    return () => ipcRenderer.removeListener('ports:changed', handler);
  },

  // ── Serial Monitor ───────────────────────────────────
  openSerial:  (port, baudRate)        => invoke('serial:open',   { port, baudRate }),
  closeSerial: ()                      => invoke('serial:close'),
  writeSerial: (text)                  => invoke('serial:write',  { text }),
  isSerialOpen: ()                     => invoke('serial:isOpen'),
  probeBoardVersion: (port)            => invoke('serial:probeVersion', { port }),
  // Board Forensics [B-543]
  forensicsSummary:        (serial)                   => invoke('forensics:summary', { serial }),
  forensicsSetOfferDeclined: (serial, declined = true) => invoke('forensics:setOfferDeclined', { serial, declined }),
  forensicsCapture:        (port, serial, inBootloader) => invoke('forensics:capture', { port, serial, inBootloader }),
  forensicsDfuSerials:     ()                         => invoke('forensics:dfuSerials'),
  forensicsDfuStamp:       (serial)                   => invoke('forensics:dfuStamp', { serial }),
  forensicsRecordLastFlash: (serial, record)          => invoke('forensics:recordLastFlash', { serial, record }),
  forensicsRestore:        (port, serial, captureId, flashId) => invoke('forensics:restore', { port, serial, captureId, flashId }),
  forensicsRecords:        (serial)                   => invoke('forensics:records', { serial }),
  forensicsLeaveBootloader: (serial)                  => invoke('forensics:leaveBootloader', { serial }),
  forensicsBuildStamp:     (sourceDir)                => invoke('forensics:buildStamp', { sourceDir }),
  forensicsLog:            (serial, type, data)       => invoke('forensics:log', { serial, type, data }),
  onForensicsProgress: (cb) => {
    const handler = (_, d) => cb(d);
    ipcRenderer.on('forensics:progress', handler);
    return () => ipcRenderer.removeListener('forensics:progress', handler);
  },
  restartBoardAfterEject: (boardSerial, portPath) => invoke('board:restartAfterEject', { boardSerial, portPath }),
  boardPortForSerial: (boardSerial) => invoke('board:portForSerial', { boardSerial }),
  boardSdSharedInApp: (portPath) => invoke('board:sdSharedInApp', { portPath }),
  boardForgetSdShared: (portPath) => invoke('board:forgetSdShared', { portPath }),
  onSerialData: (cb) => {
    const handler = (_, data) => cb(data);
    ipcRenderer.on('serial:data', handler);
    return () => ipcRenderer.removeListener('serial:data', handler);
  },
  onSerialClosed: (cb) => {
    const handler = (_, data) => cb(data);
    ipcRenderer.on('serial:closed', handler);
    return () => ipcRenderer.removeListener('serial:closed', handler);
  },

  // ── Build events (main → renderer) ──────────────────
  // Each returns an unsubscribe function — call it to clean up
  onBuildLog: (cb) => {
    const handler = (_, data) => cb(data);
    ipcRenderer.on('build:log', handler);
    return () => ipcRenderer.removeListener('build:log', handler);
  },
  onBuildStatus: (cb) => {
    const handler = (_, data) => cb(data);
    ipcRenderer.on('build:status', handler);
    return () => ipcRenderer.removeListener('build:status', handler);
  },
  onBuildDone: (cb) => {
    const handler = (_, data) => cb(data);
    ipcRenderer.on('build:done', handler);
    return () => ipcRenderer.removeListener('build:done', handler);
  },
  // ── ProffieOS versions ───────────────────────────────────
  listProffieVersions: ()                        => invoke('proffieOS:listVersions'),
  getSelectedVersion:  ()                        => invoke('proffieOS:getSelected'),
  getOSVersionMap:     ()                        => invoke('proffieOS:osVersionMap'),
  getAddonsVersionFor: (configContent, versionName) => invoke('proffieOS:addonsVersionFor', { configContent, versionName }),
  getArgumentNames:    (versionName)             => invoke('proffieOS:getArgumentNames', versionName),
  selectVersion:       (name)                    => invoke('proffieOS:selectVersion', name),
  selectFolder:        ()                        => invoke('dialog:selectFolder'),
  validateVersionSource: (sourcePath)            => invoke('proffieOS:validateSource', sourcePath),
  importVersion:       (sourcePath, versionName, proffieVersion) => invoke('proffieOS:importVersion', { sourcePath, versionName, proffieVersion }),
  // [B-488] The import modal's Cancel, for both of its paths (Import and
  // Duplicate), plus the file count so the dialog can show that work is moving
  // rather than only that it is busy.
  cancelVersionImport: ()                                        => invoke('versions:importCancel'),
  // [B-424] Stops a link download in flight. The archive is routinely 100 MB+,
  // so this is the longest wait on the import side.
  cancelLinkImport:    ()                                        => invoke('linkImport:cancel'),
  // [B-424] Stops a common-folder import mid-copy. The partial is discarded.
  cancelCommonImport:  ()                                        => invoke('common:importCancel'),
  discardCheckedCommon: (params)                                  => invoke('common:discardChecked', params),
  // [B-475] Attaching a receipt is streamed now, so it can report bytes and be
  // stopped per chunk. A cancel throws the staged bytes away.
  cancelAttachmentAdd: ()                                        => invoke('attachments:addCancel'),
  onAttachmentAddProgress: (cb) => {
    const handler = (_, data) => cb(data);
    ipcRenderer.on('attachments:addProgress', handler);
    return () => ipcRenderer.removeListener('attachments:addProgress', handler);
  },
  onVersionImportProgress: (cb) => {
    const handler = (_, data) => cb(data);
    ipcRenderer.on('versions:importProgress', handler);
    return () => ipcRenderer.removeListener('versions:importProgress', handler);
  },
  listVersionsDetails: ()                      => invoke('versions:listDetails'),
  readVersionNotes:    (name)                  => invoke('versions:readNotes', name),
  writeVersionNotes:   (name, content)         => invoke('versions:writeNotes', { name, content }),
  renameVersion:       (oldName, newName)      => invoke('versions:rename', { oldName, newName }),
  duplicateVersion:    (name, newName)         => invoke('versions:duplicate', { name, newName }),
  deleteVersion:       (name)                  => invoke('versions:delete', name),
  openVersionFolder:   (name)                  => invoke('versions:openFolder', name),
  exportVersion:       (name)                  => invoke('versions:export', name),
  listVersionDir:      (name, subPath)         => invoke('versions:listDir', { name, subPath }),
  importProp:          (name, sourcePath, overwrite) => invoke('versions:importProp', { name, sourcePath, overwrite }),
  addedProps:          (name)                  => invoke('versions:addedProps', { name }),
  removeProp:          (name, file)            => invoke('versions:removeProp', { name, file }),
  planPropCopy:        (from, file, to)        => invoke('versions:planPropCopy', { from, file, to }),
  copyProp:            (from, file, to)        => invoke('versions:copyProp', { from, file, to }),
  readVersionFile:     (name, subPath)         => invoke('versions:readFile', { name, subPath }),
  searchVersionFiles:  (name, query)           => invoke('versions:search', { name, query }),
  versionNameIndex:    (name, stamp)           => invoke('versions:nameIndex', { name, stamp }),

  // ── Proffieboard core, chosen per ProffieOS version ──────
  // Which core a version builds against. Exposed per version rather than
  // app-wide because a config that fits on 3.6 can overflow 4.6 by kilobytes,
  // and on a 256 KB V2/V2.2 that decides whether the build links at all.
  listCoreVersions:    ()                      => invoke('core:listAvailable'),
  getCoreForVersion:   (name)                  => invoke('core:getForVersion', name),
  // Pass null as coreVersion to clear the choice and follow latest again.
  setCoreForVersion:   (name, coreVersion)     => invoke('core:setForVersion', { name, coreVersion }),
  // The JMT plugin [B-668]: make it beside its stock version and move that version's pins onto it.
  upgradeToJmtPlugin:  (base)                  => invoke('core:upgradeToJmt', { base }),
  jmtPluginOfferState: ()                      => invoke('core:jmtOfferState'),
  jmtPluginOfferAnswered: (base)               => invoke('core:jmtOfferAnswered', { base }),
  installCoreVersion:  (coreVersion)           => invoke('core:install', { coreVersion }),
  // Stop an install in flight and delete what it had written. The dropdown is
  // locked while one runs, so this is the only way out of a long download.
  cancelCoreInstall:   (coreVersion)           => invoke('core:cancelInstall', { coreVersion }),
  // Which half of "getting a core" is running: 'index', 'downloading',
  // 'installing', or null when it is over.
  onCoreInstallProgress: (cb) => {
    const handler = (_, data) => cb(data);
    ipcRenderer.on('core:installProgress', handler);
    return () => ipcRenderer.removeListener('core:installProgress', handler);
  },
  // What switching this version to another core would really cost, from what
  // is recorded rather than estimated. Same rule as the Clear-cache dialog.
  coreSwitchImpact:    (versionName, toCore)   => invoke('cache:coreSwitchImpact', { versionName, toCore }),
  fetchReleases:       ()                       => invoke('versions:fetchReleases'),
  downloadRelease:     (downloadUrl, versionName, proffieVersion) => invoke('versions:downloadRelease', { downloadUrl, versionName, proffieVersion }),
  onDownloadProgress:  (cb) => {
    const handler = (_, data) => cb(data);
    ipcRenderer.on('versions:downloadProgress', handler);
    return () => ipcRenderer.removeListener('versions:downloadProgress', handler);
  },
  fetchJmtManifest:    ()                    => invoke('versions:fetchJmtManifest'),
  checkJmtIntegrity:   (versionName, files)  => invoke('versions:checkJmtIntegrity', { versionName, files }),
  applyJmtFeatures:    (name)                => invoke('versions:applyJmtFeatures', name),
  getAddonBranch:      ()                    => invoke('versions:getAddonBranch'),
  setAddonBranch:      (branch)              => invoke('versions:setAddonBranch', branch),
  onJmtProgress:       (cb) => {
    const handler = (_, data) => cb(data);
    ipcRenderer.on('versions:jmtProgress', handler);
    return () => ipcRenderer.removeListener('versions:jmtProgress', handler);
  },

  // ── DFU ──────────────────────────────────────────────
  detectDFU:    () => invoke('dfu:detect'),
  flashDFU:     (sourceDir, serial, record, fqbn) => invoke('dfu:flash', { sourceDir, serial, record, fqbn }),
  ensureDfuDriver:   () => invoke('dfu:ensureDriver'),
  checkWebUsb:       (serial) => invoke('webusb:check', serial),
  fixWebUsb:         (serial) => invoke('webusb:fix', serial),
  onDfuSetupStatus: (cb) => {
    const handler = (_, msg) => cb(msg);
    ipcRenderer.on('dfu:setupStatus', handler);
    return () => ipcRenderer.removeListener('dfu:setupStatus', handler);
  },
  openExternal: (url) => invoke('shell:openExternal', url),
  openStyleViewer: (opts) => invoke('styleViewer:open', opts),
  onStyleViewerState: (cb) => {
    const handler = (_e, state) => cb(state);
    ipcRenderer.on('styleViewer:state', handler);
    return () => ipcRenderer.removeListener('styleViewer:state', handler);
  },
  onStyleViewerStep: (cb) => {
    const handler = (_e, dir) => cb(dir);
    ipcRenderer.on('styleViewer:step', handler);
    return () => ipcRenderer.removeListener('styleViewer:step', handler);
  },
  scanSdCards: () => invoke('sdcard:scan'),
  pickFolder: () => invoke('sdcard:pickFolder'),
  scanPath: (p) => invoke('sdcard:scanPath', p),
  listSdDir: (p) => invoke('sdcard:listDir', p),
  volumeInfo: (p) => invoke('sdcard:volumeInfo', p),
  // Async health walk ([B-348]): direct-file check, incremental folder
  // badges, cancel, and the progress stream that feeds the browser footer.
  sdExecutables: (p) => invoke('sdcard:executables', p),
  sdFolderShape: (p) => invoke('sdcard:folderShape', p),
  readSdText: (p) => invoke('sdcard:readText', p),
  readSdBytes: (p) => invoke('sdcard:readBytes', p),
  findSdConfigs: (p) => invoke('sdcard:findConfigs', p),
  analyzeSdFonts: (p) => invoke('sdcard:analyzeFonts', p),
  copyOutSd: (srcPath, destDir) => invoke('sdcard:copyOut', { srcPath, destDir }),

  checkForUpdate:  (force) => invoke('app:checkForUpdate', { force: !!force }),
  downloadUpdate:  (downloadUrl, assetName) => invoke('app:downloadUpdate', { downloadUrl, assetName }),
  installUpdate:   () => invoke('app:installUpdate'),
  onUpdateProgress: (cb) => {
    const handler = (_, data) => cb(data);
    ipcRenderer.on('app:updateProgress', handler);
    return () => ipcRenderer.removeListener('app:updateProgress', handler);
  },

  onAppClosing:    (cb) => ipcRenderer.on('app:closing', cb),
  doClose:         () => ipcRenderer.send('app:doClose'),

  // Splash lifecycle — used by the build panel to defer auto-opening
  // the log section until after the splash window has fully destroyed,
  // so the first-paint layout race that briefly let the panel grab the
  // full window during toolchain setup is avoided.
  appReady: () => ipcRenderer.send('app:ready'),
  onSplashDismissed: (cb) => {
    const handler = () => cb();
    ipcRenderer.on('app:splash-dismissed', handler);
    return () => ipcRenderer.removeListener('app:splash-dismissed', handler);
  },
  isSplashDismissed: () => invoke('app:isSplashDismissed'),
  installCheck: () => invoke('app:installCheck'),

  // ── Sound Fonts Library ───────────────────────────────
  soundFontsExists:        ()                       => invoke('soundFonts:exists'),
  createSoundFonts:        ()                       => invoke('soundFonts:create'),
  listSoundFonts:          ()                       => invoke('soundFonts:listFonts'),
  listSoundFontsWithMeta:  ()                       => invoke('soundFonts:listFontsWithMeta'),
  scanSoundFontFolder:     (folderPath)             => invoke('soundFonts:scanFolder', folderPath),
  onSoundFontExportProgress: (cb) => {
    const handler = (_, data) => cb(data);
    ipcRenderer.on('soundFonts:exportProgress', handler);
    return () => ipcRenderer.removeListener('soundFonts:exportProgress', handler);
  },

  // Per-file progress for a single source export (reading + reconstruct + compress phases).
  // Payload: { phase, fileCount, totalFiles, bytesDone, totalBytes, currentFile }.
  onSourceExportProgress: (cb) => {
    const handler = (_, data) => cb(data);
    ipcRenderer.on('soundFonts:sourceExportProgress', handler);
    return () => ipcRenderer.removeListener('soundFonts:sourceExportProgress', handler);
  },

  // Progress for the import-time "Optimizing storage…" dedup (phase 'optimize').
  onOptimizeProgress: (cb) => {
    const handler = (_, data) => cb(data);
    ipcRenderer.on('soundFonts:optimizeProgress', handler);
    return () => ipcRenderer.removeListener('soundFonts:optimizeProgress', handler);
  },

  // ── Sound Fonts — sources (Phase 1) ───────────────────
  listSources:           ()           => invoke('sources:list'),
  cleanupOrphanSources:  ()           => invoke('sources:cleanupOrphans'),
  finalizeStagedSource:  (params)     => invoke('sources:finalizeStaged', params),
  restoreCustomized:     (params)     => invoke('sources:restoreCustomized', params),
  discardCustomized:     (params)     => invoke('sources:discardCustomized', params),
  matchSourceCandidates: (params)     => invoke('sources:matchCandidates', params),
  decideImport:          (params)     => invoke('sources:decideImport', params),
  looseSounds:           (params)     => invoke('sources:looseSounds', params),
  replaceWithSource:     (params)     => invoke('sources:replaceWith', params),
  commonPacksInSource:   (params)     => invoke('common:packsInSource', params),
  fontsInPick:           (params)     => invoke('sources:fontsInPick', params),
  candidateFolder:       (params)     => invoke('sources:candidateFolder', params),
  carryReceipts:         (params)     => invoke('sources:carryReceipts', params),
  buildCommonFromSource: (params)     => invoke('common:buildFromSource', params),
  measureSourceImport:   (params)     => invoke('sources:measureImport', params),
  ensureSourceManifest:  (params)     => invoke('sources:ensureManifest', params),
  bulkImportPickRoot:    ()           => invoke('bulkImport:pickRoot'),
  getGuide:              ()           => invoke('guide:get'),
  checkGuideNow:         ()           => invoke('guide:checkNow'),
  onGuideUpdated:        (cb)         => { const h = (_e, d) => cb(d); ipcRenderer.on('guide:updated', h); return () => ipcRenderer.removeListener('guide:updated', h); },
  bulkImportScan:        (params)     => invoke('bulkImport:scan', params),
  bulkImportRun:         (params)     => invoke('bulkImport:run', params),
  bulkImportAnalyze:     (params)     => invoke('bulkImport:analyze', params),
  bulkImportDiscardPrepared: (params) => invoke('bulkImport:discardPrepared', params),
  bulkImportMatchGuided: (params)     => invoke('bulkImport:matchGuided', params),
  bulkImportCancel:      ()           => invoke('bulkImport:cancel'),
  onBulkImportProgress:  (cb) => {
    const handler = (_, data) => cb(data);
    ipcRenderer.on('bulkImport:progress', handler);
    return () => ipcRenderer.removeListener('bulkImport:progress', handler);
  },
  bulkImportEnrichGuided: (params)    => invoke('bulkImport:enrichGuided', params),
  candidatePreviews: (params)         => invoke('soundFonts:candidatePreviews', params),
  bulkImportEnrichCancel: ()          => invoke('bulkImport:enrichCancel'),
  bulkImportReadCandidateFile: (params) => invoke('bulkImport:readCandidateFile', params),
  onBulkImportEnrichProgress: (cb) => {
    const handler = (_, data) => cb(data);
    ipcRenderer.on('bulkImport:enrichProgress', handler);
    return () => ipcRenderer.removeListener('bulkImport:enrichProgress', handler);
  },
  sourceExistsByHash:    (hash)       => invoke('sources:existsByHash', hash),
  importSource:          (params)     => invoke('sources:import', params),
  joinBundle:            (params)     => invoke('sources:joinBundle', params),
  bundleFor:             (params)     => invoke('sources:bundleFor', params),
  planJoin:              (params)     => invoke('sources:planJoin', params),
  commitJoin:            (params)     => invoke('sources:commitJoin', params),
  importSourceCancel:    ()           => invoke('sources:importCancel'),
  deleteSource:          (params)     => invoke('sources:delete', params),
  updateSourceMeta:      (params)     => invoke('sources:updateMeta', params),
  optimizeSource:        (params)     => invoke('sources:optimize', params),
  onSourceImportProgress: (cb) => {
    const handler = (_, data) => cb(data);
    ipcRenderer.on('sources:importProgress', handler);
    return () => ipcRenderer.removeListener('sources:importProgress', handler);
  },
  linkImportStart:       (params)     => invoke('linkImport:start', params),
  linkImportBrowser:     (params)     => invoke('linkImport:browser', params),
  linkImportBrowserCancel: ()         => invoke('linkImport:browserCancel'),
  linkImportCleanup:     (params)     => invoke('linkImport:cleanup', params),
  linkCaptureOpen:       (params)     => invoke('linkCapture:open', params),
  linkCaptureClose:      ()           => invoke('linkCapture:close'),
  linkCaptureFonts:      (fonts)      => ipcRenderer.send('linkCapture:fonts', { fonts }),
  onLinkCapturePick: (cb) => {
    const h = (_e, p) => cb(p);
    ipcRenderer.on('linkCapture:pick', h);
    return () => ipcRenderer.removeListener('linkCapture:pick', h);
  },
  // macOS: Studio is blocked by the page while an app browser shows over it. [QA09 M24]
  onAppBrowserLock: (cb) => {
    const h = (_e, p) => cb(p);
    ipcRenderer.on('appBrowser:lock', h);
    return () => ipcRenderer.removeListener('appBrowser:lock', h);
  },
  appBrowserFront: () => ipcRenderer.send('appBrowser:front'),
  // A style builder in the in-app browser; closing it hands back the style copied there. [B-756]
  styleBuilderOpen:      (params)     => invoke('styleBuilder:open', params),
  onStyleBuilderClosed: (cb) => {
    const h = (_e, p) => cb(p);
    ipcRenderer.on('styleBuilder:closed', h);
    return () => ipcRenderer.removeListener('styleBuilder:closed', h);
  },
  onLinkCaptureUndo: (cb) => {
    const h = (_e, p) => cb(p);
    ipcRenderer.on('linkCapture:undo', h);
    return () => ipcRenderer.removeListener('linkCapture:undo', h);
  },
  onLinkImportProgress: (cb) => {
    const handler = (_, data) => cb(data);
    ipcRenderer.on('linkImport:progress', handler);
    return () => ipcRenderer.removeListener('linkImport:progress', handler);
  },

  // Format-dispatch reads (slice 2)
  browseSource:          (params)     => invoke('sources:browse', params),
  listSourceFiles:       (params)     => invoke('sources:listFiles', params),
  listSourceInnerZipFiles: (params)   => invoke('sources:listInnerZipFiles', params),
  readSourceFile:        (params)     => invoke('sources:readFile', params),
  // [B-203] Size a source before any bar goes up, so the checks look like every other door.
  sourceExportSize:      (params)     => invoke('sources:exportSize', params),
  exportSourceToDownloads: (params)   => invoke('sources:exportToDownloads', params),
  // Many sources as ONE operation, with an all-or-nothing rollback on cancel. [B-420, 2026-09-23]
  // The delete flows hand over 1 or many and get back what landed; a cancel returns nothing landed
  // because the finished ones are removed too.
  exportManySourcesToDownloads: (params) => invoke('sources:exportManyToDownloads', params),
  pickExportDir:           (params)   => invoke('dialog:pickExportDir', params),
  onExportPickerOpened:    (cb) => {
    const handler = () => cb();
    ipcRenderer.on('dialog:exportPickerOpened', handler);
    return () => ipcRenderer.removeListener('dialog:exportPickerOpened', handler);
  },
  // [B-420] The single-FILE twin, so the renderer owns that picker too and the shared runner
  // can own everything after it. Returns { ok, destFile } or { ok:false, canceled }.
  pickExportFilePath:      (params)   => invoke('dialog:pickExportFilePath', params),
  showItemInFolder:        (p)        => invoke('shell:showItemInFolder', p),
  exportLog:               (params)   => invoke('logs:export', params),
  openFolder:              (p)        => invoke('shell:openFolder', p),
  onFileOpsCopyProgress: (cb) => {
    const handler = (_, data) => cb(data);
    ipcRenderer.on('fileOps:copyProgress', handler);
    return () => ipcRenderer.removeListener('fileOps:copyProgress', handler);
  },
  detectSourceVendor:    (params)     => invoke('sources:detectVendor', params),
  detectSourceCandidates: (params)    => invoke('sources:detectCandidates', params),

  // Library entries (Phase 1, slice 5)
  listEntries:           ()           => invoke('entries:list'),
  entryExistsByName:     (name)       => invoke('entries:existsByName', name),
  entryCustomization:    (params)     => invoke('entries:customization', params),
  inspectFontFolder:     (params)     => invoke('sources:inspectFolder', params),
  createEntry:           (params)     => invoke('entries:create', params),
  replaceEntryFiles:     (params)     => invoke('entries:replaceFiles', params),
  makeVersionTheFont:    (params)     => invoke('entries:makeVersionTheFont', params),   // [B-728]
  duplicateEntry:        (params)     => invoke('entries:duplicate', params),
  updateEntryMeta:       (params)     => invoke('entries:updateMeta', params),
  forgetFormerName:      (params)     => invoke('entries:forgetFormerName', params),
  addImportAliases:      (params)     => invoke('entries:addImportAliases', params),
  renameEntries:         (params)     => invoke('entries:renameMany', params),
  deleteEntry:           (params)     => invoke('entries:delete', params),
  markEntrySeen:         (params)     => invoke('entries:markSeen', params),
  markEntryNew:          (params)     => invoke('entries:markNew', params),
  listEntriesBySource:   (params)     => invoke('entries:listBySource', params),
  listSourceDocs:        (params)     => invoke('sources:listDocs', params),
  readSourceDocBytes:    (params)     => invoke('sources:readDocBytes', params),
  exportSourceDoc:       (params)     => invoke('sources:exportDoc', params),
  listAttachments:       (params)     => invoke('attachments:list', params),
  openAttachment:        (params)     => invoke('attachments:open', params),
  unlinkAttachment:      (params)     => invoke('attachments:unlink', params),
  listAllAttachments:    ()           => invoke('attachments:listAll'),
  linkAttachments:       (params)     => invoke('attachments:link', params),
  readAttachment:        (params)     => invoke('attachments:read', params),
  sourcesForAttachment:  (params)     => invoke('attachments:sourcesFor', params),
  setAttachmentLabel:    (params)     => invoke('attachments:setLabel', params),
  linkAttachmentToSources: (params)   => invoke('attachments:linkToSources', params),
  pickAttachmentFile:    ()           => invoke('attachments:pickFile'),
  addAttachmentToSources: (params)    => invoke('attachments:addToSources', params),
  removeAttachmentEverywhere: (params) => invoke('attachments:removeEverywhere', params),
  listEntryDocs:         (params)     => invoke('entries:listDocs', params),
  listEntryFiles:        (params)     => invoke('entries:listFiles', params),
  entryFileStates:       (params)     => invoke('entries:fileStates', params),
  restoreEntryFile:      (params)     => invoke('entries:restoreFile', params),

  // Reorganize ops (entry detail modal)
  reorganizeDetect:      (params)     => invoke('reorganize:detect', params),
  reorganizeGroup:       (params)     => invoke('reorganize:group', params),
  reorganizeFlatten:     (params)     => invoke('reorganize:flatten', params),
  reorganizeReorder:     (params)     => invoke('reorganize:reorder', params),
  reorganizeFindReplace: (params)     => invoke('reorganize:findReplace', params),
  reorganizeRenumber:    (params)     => invoke('reorganize:renumber', params),
  hashFiles:             (params)     => invoke('hash:files', params),
  sfExportFiles:         (params)     => invoke('sfFile:export', params),
  // ONE CANCEL FOR EVERY EXPORT DOOR. Takes no argument on purpose: it cancels whatever is in
  // flight rather than a run the renderer has to identify. Aiming a cancel at one remembered run
  // is the exact bug written up in bulkImportGate.js, where it happened twice. [B-005 item 4]
  exportCancel:          ()           => invoke('export:cancel'),
  // [B-364] Acting on a program the export refused to carry. Both re-verify the
  // bytes in the main process before removing anything.
  sfProgramImpound:      (params)     => invoke('sfProgram:impound', params),
  sfProgramRelease:      (params)     => invoke('sfProgram:release', params),
  sfProgramDiscard:      (params)     => invoke('sfProgram:discard', params),
  sfProgramDelete:       (params)     => invoke('sfProgram:delete', params),
  sfProgramQuarantine:   (params)     => invoke('sfProgram:quarantine', params),
  fileOpsCopy:           (params)     => invoke('fileOps:copy', params),
  fileOpsSameFile:       (params)     => invoke('fileOps:sameFile', params),
  fileOpsMove:           (params)     => invoke('fileOps:move', params),
  fileOpsDelete:         (params)     => invoke('fileOps:delete', params),
  fileOpsRename:         (params)     => invoke('fileOps:rename', params),
  fileOpsCreateSubfolder:(params)     => invoke('fileOps:createSubfolder', params),
  fileOpsAddFiles:       (params)     => invoke('fileOps:addFiles', params),
  selectAudioFiles:      (params)     => invoke('dialog:selectAudioFiles', params),
  readEntryDocBytes:     (params)     => invoke('entries:readDocBytes', params),
  exportEntryDoc:        (params)     => invoke('entries:exportDoc', params),
  exportEntryToFolder:   (params)     => invoke('entries:exportToFolder', params),
  // Plan a whole export up front so the progress bar can be sized before it is drawn.
  // `known` carries what the compare scan already hashed, so the plan does not re-read it.
  // { names, destDir, known? } -> { ok, plans: { [name]: plan }, workBytes }
  planFolderWrites:      (params)     => invoke('entries:planFolderWrites', params),
  // [B-203] Will the write fit? 0.3ms, statfs only - safe to call before any write.
  checkExportDest:       (params)     => invoke('exportDest:check', params),
  // [B-203] What is the destination attached to? ~1.9s (one PowerShell spawn), so start
  // it early and read it later. Never await it between a click and the work starting.
  // [B-005 item 4] Since 2026-09-21 this answers ONLY "is it a card through a
  // Proffieboard". If all you need is removable-or-not, use identifyExportDest - it is the
  // same fact for 1/20th of the time, and buying the walk to get it was why several doors
  // quietly never offered a safe eject.
  classifyExportDest:    (params)     => invoke('exportDest:classify', params),
  exportDestReachable:   (params)     => invoke('exportDest:reachable', params),
  // [B-005 item 4] "What have we just been handed?" ~85ms, no PowerShell. Returns
  // { removable, kind } or null for "cannot tell". Cheap enough to sit on a write path.
  identifyExportDest:    (params)     => invoke('exportDest:identify', params),
  // [B-424] { files, bytes } for a picked file or folder. Feeds the IMPORT side's slow-card
  // threshold, which had no way to size a source before the copy started - a file picker returns
  // paths, and the font import learns its total only from progress events once it is running.
  measurePath:           (params)     => invoke('path:measure', params),
  // [B-005 item 4] THE ONE PREFLIGHT. Fit refusal + board-card warning in a single call,
  // and it returns `boardCard` and `removable` so the cancel-cleanup rule and the safe-eject
  // offer reuse that answer instead of each paying for their own device lookup.
  // Pass classify:true only when the answer is wanted; it is the ~1.9s spawn.
  preflightExportDest:   (params)     => invoke('exportDest:preflight', params),
  // [B-005 item 4] Safe eject. Takes a DRIVE LETTER, not a path - one physical reader can
  // hold two letters, so the eject is per-volume or it takes a sibling card with it.
  // Resolves with one of three honest outcomes: ejected / returned / busy. Never a success
  // it cannot verify: the shell verb is fire-and-forget, so the module watches the media go.
  // [B-005 item 4] Removes ONLY a folder this app set aside - main refuses anything whose
  // name does not start with "DELETE.". Not a general-purpose delete, deliberately.
  removePath:            (params)     => invoke('fs:removeSetAside', params),
  // Takes { destDir }, NOT a drive letter. The module resolves a destination to whatever
  // its platform watches (E:\, /Volumes/NAME, /media/<user>/NAME), so this contract does not
  // change when macOS and Linux are implemented behind it.
  ejectMedia:            (params)     => invoke('media:eject', params),
  isMediaPresent:        (params)     => invoke('media:present', params),
  // Per-OS words, asked for once. So a Mac build never says "Windows", and a message that
  // describes a Windows-only BEHAVIOR (the drive letter that stays behind) is absent rather
  // than translated. See media:vocabulary in main.js.
  // Returns { mountPath, label } or null. Null is the platform saying "nothing to eject here",
  // which is how the renderer avoids owning any opinion about what a volume path looks like.
  resolveMedia:          (params)     => invoke('media:resolve', params),
  mediaVocabulary:       ()           => invoke('media:vocabulary'),
  mediaNote:             (params)     => invoke('media:note', params),
  // [B-402] One manifest write per operation, called at the very end. See main.js.
  syncManifestState:     (params)     => invoke('syncManifest:state', params),
  syncManifestCommit:    (params)     => invoke('syncManifest:commit', params),
  // [B-229] SD Export only — the readme, plus the config when the setting allows it.
  writeProvenance:       (params)     => invoke('provenance:write', params),
  entryFolderExistsAt:   (params)     => invoke('entries:existsAt', params),
  resolveEntryContentDirty: (params)  => invoke('entries:resolveContentDirty', params),
  selectSaveDestination: ()           => invoke('dialog:selectSaveDestination'),

  // Common folder management (Sound Fonts → side panel)
  listCommons:           ()           => invoke('common:list'),
  commonNameInUse:       (params)     => invoke('common:nameInUse', params),
  importCommonFromFolder:(params)     => invoke('common:importFromFolder', params),
  classifyIncomingCommon:(params)     => invoke('common:classifyIncoming', params),
  scanIncomingCommon:    (params)     => invoke('common:scanIncoming', params),
  importCommonFromZip:   (params)     => invoke('common:importFromZip', params),
  inspectIncomingCommonZip: (params)  => invoke('common:inspectIncomingZip', params),
  inspectIncomingCommonFolder: (params) => invoke('common:inspectIncomingFolder', params),
  renameCommon:          (params)     => invoke('common:rename', params),
  addCommonAlias:        (params)     => invoke('common:addAlias', params),
  forgetCommonAlias:     (params)     => invoke('common:forgetAlias', params),
  duplicateCommon:       (params)     => invoke('common:duplicate', params),
  deleteCommon:          (params)     => invoke('common:delete', params),
  commonCustomization:   (params)     => invoke('common:customization', params),
  commonFileStates:      (params)     => invoke('common:fileStates', params),
  restoreCommonFile:     (params)     => invoke('common:restoreFile', params),
  listCommonFiles:       (params)     => invoke('common:listFiles', params),
  addCommonFiles:        (params)     => invoke('common:addFiles', params),
  listJmtSounds:         (params)     => invoke('common:jmtSounds', params),
  addJmtSounds:          (params)     => invoke('common:addJmtSounds', params),
  renameCommonFile:      (params)     => invoke('common:renameFile', params),
  deleteCommonFile:      (params)     => invoke('common:deleteFile', params),
  createCommonSubfolder: (params)     => invoke('common:createSubfolder', params),
  copyCommonFiles:       (params)     => invoke('common:copyFiles', params),
  moveCommonFiles:       (params)     => invoke('common:moveFiles', params),
  readCommonFileBytes:   (params)     => invoke('common:readFileBytes', params),
  findCommonPicture:     (params)     => invoke('common:findPicture', params),
  findEntryPicture:      (params)     => invoke('entries:findPicture', params),
  findSourcePicture:     (params)     => invoke('sources:findPicture', params),
  setSourcePicture:      (params)     => invoke('sources:setPicture', params),
  clearSourcePicture:    (params)     => invoke('sources:clearPicture', params),
  sourcePictureToTemp:   (params)     => invoke('sources:pictureToTemp', params),
  getSourceOwnPicture:   (params)     => invoke('sources:ownPicture', params),
  selectPicture:         ()           => invoke('dialog:selectPicture'),
  pictureFromCopied:     (params)     => invoke('picture:fromCopied', params),
  pictureToPng:          (params)     => invoke('picture:toPng', params),
  onPicturesLanded: (cb) => {
    const handler = (_, data) => cb(data);
    ipcRenderer.on('pictures:landed', handler);
    return () => ipcRenderer.removeListener('pictures:landed', handler);
  },
  commonFolderExistsAt:  (params)     => invoke('common:folderExistsAt', params),
  commonMatchesAt:       (params)     => invoke('common:matchesAt', params),
  writeCommonMarker:     (params)     => invoke('common:writeMarker', params),
  pickExportZipPath:     (params)     => invoke('common:pickExportZipPath', params),
  exportCommonAsZip:     (params)     => invoke('common:exportAsZip', params),
  exportCommonToFolder:  (params)     => invoke('common:exportToFolder', params),
  resolveCommonContentDirty: (params) => invoke('common:resolveContentDirty', params),
  setCommonGroup:        (params)     => invoke('common:setGroup', params),
  setCommonDescription:  (params)     => invoke('common:setDescription', params),
  setCommonGroupMany:    (params)     => invoke('common:setGroupMany', params),
  renameCommonGroup:     (params)     => invoke('common:renameGroup', params),
  deleteCommonGroup:     (params)     => invoke('common:deleteGroup', params),

  // Shared Tracks folder (maps to /tracks/ at SD card root)
  // [B-318] The library size figure. Returns the LAST KNOWN value immediately and recomputes
  // behind the caller, so nothing ever waits on a 15,000-file walk. The fresh figure arrives
  // on onSoundFontsSizeUpdated.
  soundFontsSize:        ()           => invoke('soundFonts:size'),
  onSoundFontsSizeUpdated: (handler) => {
    const fn = (_e, figure) => handler(figure);
    ipcRenderer.on('soundFonts:sizeUpdated', fn);
    return () => ipcRenderer.removeListener('soundFonts:sizeUpdated', fn);
  },
  sharedTracksExists:    ()           => invoke('sharedTracks:exists'),
  soundFontsIsEmpty:     ()           => invoke('soundFonts:isEmpty'),
  sharedTracksCreate:    ()           => invoke('sharedTracks:create'),
  sharedTracksListFiles: ()           => invoke('sharedTracks:listFiles'),
  sharedTracksAddFiles:  (params)     => invoke('sharedTracks:addFiles', params),
  // [B-400] One subscription for every +Add door; the payload is {done,total,name} in BYTES.
  onSoundFontByteProgress: (cb) => {
    const handler = (_, d) => cb(d);
    ipcRenderer.on('soundFonts:byteProgress', handler);
    return () => ipcRenderer.removeListener('soundFonts:byteProgress', handler);
  },
  sharedTracksRenameFile:(params)     => invoke('sharedTracks:renameFile', params),
  sharedTracksForgetAlias:(params)    => invoke('sharedTracks:forgetAlias', params),
  sharedTracksAddAlias:  (params)     => invoke('sharedTracks:addAlias', params),
  sharedTracksDeleteFile:(params)     => invoke('sharedTracks:deleteFile', params),
  sharedTracksDelete:    ()           => invoke('sharedTracks:delete'),
  sharedTracksFolderExistsAt:(params) => invoke('sharedTracks:folderExistsAt', params),
  sharedTracksExistsAt:      (params) => invoke('sharedTracks:existsAt', params),
  sharedTracksPlanExport:    (params) => invoke('sharedTracks:planExport', params),
  onSharedTracksPlanProgress: (cb) => {
    const handler = (_, data) => cb(data);
    ipcRenderer.on('sharedTracks:planProgress', handler);
    return () => ipcRenderer.removeListener('sharedTracks:planProgress', handler);
  },
  listDestFolders:       (params)     => invoke('soundFonts:listDestFolders', params),
  entryMatchesAt:        (params)     => invoke('soundFonts:entryMatchesAt', params),
  recordFolderAt:        (params)     => invoke('soundFonts:recordFolderAt', params),
  sharedTracksExportToFolder:(params) => invoke('sharedTracks:exportToFolder', params),
  sharedTracksReadFileBytes:(params)  => invoke('sharedTracks:readFileBytes', params),

  // Voicepack catalog + downloader (Sound Fonts → common folder → Get Voicepack)
  voicepackGetCatalog:   ()           => invoke('voicepack:getCatalog'),
  voicepackDownloadSample:(params)    => invoke('voicepack:downloadSample', params),
  voicepackInstall:      (params)     => invoke('voicepack:install', params),
  voicepackDownload:     (params)     => invoke('voicepack:download', params),
  voicepackRemoveDownload:(params)    => invoke('voicepack:removeDownload', params),
  sfBackupPrep:          (params)     => invoke('sfBackup:prep', params),
  sfBackupExport:        (params)     => invoke('sfBackup:export', params),
  sfBackupCancel:        (params)     => invoke('sfBackup:cancel', params),
  selectBackupExportPath:()           => invoke('dialog:selectBackupExportPath'),
  selectBackupImportPath:()           => invoke('dialog:selectBackupImportPath'),
  sfBackupInspect:       (params)     => invoke('sfBackup:inspect', params),
  sfBackupApplyReplace:  (params)     => invoke('sfBackup:applyReplace', params),
  sfBackupSurveyMerge:   (params)     => invoke('sfBackup:surveyMerge', params),
  sfBackupApplyMerge:    (params)     => invoke('sfBackup:applyMerge', params),
  onSfBackupProgress:    (cb) => {
    const handler = (_, data) => cb(data);
    ipcRenderer.on('sfBackup:progress', handler);
    return () => ipcRenderer.removeListener('sfBackup:progress', handler);
  },
  selectCommonFiles:     ()           => invoke('dialog:selectCommonFiles'),
  selectCommonSource:    (params)     => invoke('dialog:selectCommonSource', params),
  onEntryCreateProgress: (cb) => {
    const handler = (_, data) => cb(data);
    ipcRenderer.on('entries:createProgress', handler);
    return () => ipcRenderer.removeListener('entries:createProgress', handler);
  },
  selectSoundFontSource: (params) => invoke('dialog:selectSoundFontSource', params),

  readClipboard:   () => invoke('clipboard:read'),
  writeClipboard:  (text) => invoke('clipboard:write', text),
  clipboardImageToTemp: (params) => invoke('clipboard:imageToTemp', params),
  clipboardCleanupTemp: (params) => invoke('clipboard:cleanupTemp', params),
  clipboardClearForCopy: () => invoke('clipboard:clearForCopy'),
  clipboardHasImage: () => invoke('clipboard:hasImage'),

});