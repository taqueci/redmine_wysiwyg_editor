(function(root, factory) {
  if (typeof exports === 'object') {
    module.exports = factory(require('jquery'),
                             require('rwe-to-textile'),
                             require('turndown'),
                             require('rwe-turndown-plugin-gfm'),
                             {});
  } else {
    var tt = (typeof toTextile !== 'undefined') ? toTextile : null;
    var td = (typeof TurndownService !== 'undefined') ? TurndownService : null;
    var gfm = (typeof turndownPluginGfm !== 'undefined') ? turndownPluginGfm : null;

    root.RedmineWysiwygEditor = factory($, tt, td, gfm, navigator);
  }
}(this, function($, toTextile, TurndownService, turndownPluginGfm, navigator) {

var RedmineWysiwygEditor = function(jstEditor, previewUrl) {
  this._jstEditor = jstEditor;
  this._previewUrl = previewUrl;
  this._postInit = function() {};

  this._prefix = '/';
  this._format = 'textile';
  this._language = 'en';
  this._i18n = {
    textile: 'Textile',
    markdown: 'Markdown',
    visual: 'Visual editor',
    preview: 'Preview',
    project: 'Project',
    page: 'Page',
    text: 'Text',
    mainPage: 'Main page',
    insertWikiLink: 'Insert Wiki link'
  };

  this._project = {};

  this._attachment = {};
  this._attachmentUploader = function() { return false; };
  this._attachmentUploading = {};

  this._htmlTagAllowed = false;

  this._defaultModeKey = 'redmine-wysiwyg-editor-mode';

  this._iOS = /iP(hone|(o|a)d)/.test(navigator.userAgent);

  this._cache = {};
};

RedmineWysiwygEditor.prototype.setPostInitCallback = function(func) {
  this._postInit = func;
};

RedmineWysiwygEditor.prototype.setPrefixPath = function(path) {
  this._prefix = path + (path.endsWith('/') ? '' : '/');
};

RedmineWysiwygEditor.prototype.setFormat = function(format) {
  this._format = format;
};

RedmineWysiwygEditor.prototype.setLanguage = function(lang) {
  var LANG_RM2TINY = {
    'ar': 'ar',
    'az': 'az',
    'bg': 'bg-BG',
    'ca': 'ca',
    'cs': 'cs',
    'da': 'da',
    'de': 'de',
    'el': 'el',
    'es': 'es',
    'es-PA': 'ex-MX',
    'et': 'et',
    'eu': 'eu',
    'fa': 'fa',
    'fi': 'fi',
    'fr': 'fr-FR',
    'gl': 'gl',
    'he': 'he-IL',
    'hr': 'hr',
    'hu': 'hu-HU',
    'id': 'id',
    'it': 'it',
    'ja': 'ja',
    'ko': 'ko-KR',
    'lt': 'lt',
    'lv': 'lv',
    'nl': 'nl',
    'pl': 'pl',
    'pt': 'pt-PT',
    'pt-BR': 'pt-BR',
    'ro': 'ro',
    'ru': 'ru',
    'sk': 'sk',
    'sl': 'sl-SI',
    'sq': 'sq',
    'sr': 'sr',
    'sv': 'sv-SE',
    'ta-IN': 'ta',
    'th': 'th-TH',
    'tr': 'tr',
    'uk': 'uk',
    'vi': 'vi',
    'zh': 'zh-CN',
    'zh-TW': 'zh-TW'
  };

  this._language = (lang in LANG_RM2TINY) ? LANG_RM2TINY[lang] : 'en';
};

RedmineWysiwygEditor.prototype.setI18n = function(data) {
  this._i18n = data;
};

RedmineWysiwygEditor.prototype.setAttachments = function(files) {
  var self = this;
  var attachment = {};

  files.forEach(function(file) {
    var id = self._attachment[file.name];

    if (!id || (file.id >= id)) attachment[file.name] = file.id;

    self._attachmentCallback(file.name, file.id);
  });

  self._attachment = attachment;
};

RedmineWysiwygEditor.prototype.setAttachmentUploader = function(handler) {
  this._attachmentUploader = handler;
};

RedmineWysiwygEditor.prototype.setHtmlTagAllowed = function(isAllowed) {
  this._htmlTagAllowed = isAllowed;
};

RedmineWysiwygEditor.prototype.setProject = function(id, key) {
  this._project = {id: id, key: key};
};

RedmineWysiwygEditor.prototype.setAutocomplete = function(enabled) {
  this._autocomplete = enabled;
};

RedmineWysiwygEditor.prototype.setTabModeSwitch = function(isTab) {
  this._tabModeSwitch = isTab;
};

RedmineWysiwygEditor.prototype.setDarkMode = function(isDarkMode) {
  this._darkMode = isDarkMode;
};

RedmineWysiwygEditor.prototype.init = function(editorSetting) {
  var self = this;

  var container = self._jstEditor.parent();

  if (container.find('.wysiwyg-editor').length > 0) return false;

  var editorHtml = '<div class="wysiwyg-editor"><div></div></div>';

  var previewHtml = '<div class="wysiwyg-editor-preview wiki"></div>';

  var modeTabHtml = self._tabModeSwitch ? '' :
      '<div class="wysiwyg-editor-tab"><ul>' +
      '<li><a href="#" data-type="text" class="active">' +
      self._i18n[self._format] + '</a></li>' +
      '<li><a href="#" data-type="visual">' +
      self._i18n.visual + '</a></li>' +
      '<li><a href="#" data-type="preview">' +
      self._i18n.preview + '</a></li>' +
      '</ul></div>';

  self._jstEditorTextArea = self._jstEditor.find('textarea');

  self._jstEditorTextArea.after(previewHtml);
  self._jstEditor.after(editorHtml + modeTabHtml);

  self._visualEditor = container.find('.wysiwyg-editor').hide();
  self._preview = container.find('.wysiwyg-editor-preview').hide();
  self._modeTab = container.find('.wysiwyg-editor-tab');

  var jstTabs = container.find('.jstTabs');
  var jstElements = container.find('.jstElements');

  if (jstTabs.length > 0) {
    if (self._tabModeSwitch) {
      self._jstElements = jstElements;
      self._tabsUl = jstTabs[0].firstChild;
      self._tabsUl.removeChild(self._tabsUl.firstChild);
      self._tabsUl.removeChild(self._tabsUl.firstChild);

      /* global jsToolBar, jsTab */

      jsToolBar.strings['rwe-preview'] = self._i18n.preview;
      var prvtab = new jsTab('rwe-preview', false);
      prvtab.onclick = function(){
        self._changeMode('preview');
        return false;
      };
      self._tabsUl.insertBefore(prvtab, self._tabsUl.firstChild);

      jsToolBar.strings['rwe-visual'] = self._i18n.visual;
      var vistab = new jsTab('rwe-visual', false);
      vistab.onclick = function() {
        self._changeMode('visual');
        return false;
      };
       self._tabsUl.insertBefore(vistab, self._tabsUl.firstChild);

      jsToolBar.strings['rwe-text'] = self._i18n[self._format];
      var stdtab = new jsTab('rwe-text', true);
      stdtab.onclick = function() {
        self._changeMode('text');
        return false;
      };
      self._tabsUl.insertBefore(stdtab, self._tabsUl.firstChild);
    } else {
      $('#content .jstBlock .jstTabs ul li:not(.tab-elements)').hide();
      self._jstElements = jstTabs;
    }

    self._oldPreviewAccess = false;
    self._preview.addClass('wiki-preview');
  } else {
    self._jstElements = jstElements;
    self._oldPreviewAccess = true;
  }

  self._modeTab.on('click', 'li a', function(e) {
    e.preventDefault();
    self._changeMode($(this).data('type'));
  });

  self._defaultMode =
    (('localStorage' in window) && (window.localStorage !== null)) ? {
      get: function() {
        return localStorage.getItem(self._defaultModeKey) || 'text';
      },
      set: function(mode) {
        localStorage.setItem(self._defaultModeKey, mode);
      }
    } : {
      get: function() { return 'text'; },
      set: function() {}
    };

  self._initTinymce(editorSetting);

  return true;
};

RedmineWysiwygEditor.prototype.changeMode = function(mode) {
  var self = this;

  if (!self._editor) return false;

  if ((self._mode === 'visual') && (mode !== 'visual')) self._setTextContent();

  return self._changeMode(mode);
};

RedmineWysiwygEditor.prototype._changeMode = function(mode) {
  var self = this;

  if (!self._editor) return false;

  if (self._tabModeSwitch) {
    for (var i = 0; i < 3; i++) {
      var thisTab = self._tabsUl.childNodes[i].firstChild;
      if (thisTab.classList.contains('tab-rwe-' + mode)) {
        thisTab.classList.add('selected');
      } else {
        thisTab.classList.remove('selected');
      }
    }
  } else {
    self._modeTab.find('li a').each(function() {
      if ($(this).data('type') === mode) $(this).addClass('active');
      else $(this).removeClass('active');
    });
  }

  switch (mode) {
  case 'visual':
    self._setVisualContent();
    self._visualEditor.show();

    self._jstElements.hide();
    self._jstEditor.hide();
    self._preview.hide();

    self._mode = mode;
    self._defaultMode.set(mode);
    break;
  case 'preview':
    // Note text content is set by blur event except for iOS.
    if (self._iOS && (self._mode === 'visual')) self._editor.fire('blur');
    self._setPreview();
    self._preview.show();
    self._jstEditor.show();

    self._jstElements.hide();
    self._jstEditorTextArea.hide();
    self._visualEditor.hide();

    self._mode = mode;
    break;
  default:
    // Note text content is set by blur event except for iOS.
    if (self._iOS) self._editor.fire('blur');
    self._jstElements.show();
    self._jstEditorTextArea.show();
    self._jstEditor.show();

    self._visualEditor.hide();
    self._preview.hide();

    self._mode = 'text';
    self._defaultMode.set('text');
    break;
  }

  return true;
};

RedmineWysiwygEditor.prototype.updateVisualEditor = function() {
  var self = this;

  if (!self._editor) return false;

  if (self._mode === 'visual') {
    self._setTextContent();
    self._setVisualContent();
  }

  return true;
};

RedmineWysiwygEditor.prototype.updateVisualContent = function() {
  var self = this;

  if (!self._editor) return false;

  if (self._mode === 'visual') self._setVisualContent();

  return true;
};

RedmineWysiwygEditor.prototype._initTinymce = function(setting) {
  var self = this;

  var style = 'pre { padding: .5em 1em; background: #fafafa; border: 1px solid #e2e2e2; border-radius: 3px; width: auto; white-space: pre-wrap; }' +
      'code { padding: .1em .2em; background-color: rgba(0,0,0,0.04); border-radius: 3px; }' +
      'pre code { padding: 0; background: none; }' +
      'blockquote { color: #6c757d; margin: .5em 0; padding: 0 1em; border-left: 2px solid rgba(0,0,0,0.15); }' +
      'a.issue, a.version, a.attachment, a.changeset, a.source, a.project, a.user, a.mention { padding: .1em .2em; background-color: rgba(0,0,0,0.6); border-radius: 3px; color: white; text-decoration: none; font-size: 80%; }' +
      'a.version::before { content: "version:"; }' +
      'a.attachment::before { content: "attachment:"; }' +
      'a.project::before { content: "project:"; }' +
      'a.user::before { content: "@"; }' +
      'a.wiki-page { padding: .1em .4em; background-color: rgba(0,0,0,0.05); border-radius: 3px; text-decoration: none; font-size: 95%; }';

  var callback = function(editor) {
    self._control = self._toolbarControls();

    editor.on('blur', function() {
      self._setTextContent();
      self._enableUpdatingToolbar(false);
    }).on('focusout', function() {
      if (self._iOS) self._editor.fire('blur');
    }).on('focus', function() {
      self._enableUpdatingToolbar(true);
    }).on('paste', function(e) {
      self._pasteEventHandler(e);
      self._setChanged();
    }).on('dragover', function(e) {
      e.preventDefault();
    }).on('drop', function(e) {
      self._dropEventHandler(e);
      self._setChanged();
    }).on('keyup', function() {
      self._setChanged();
    });

    self._changeMode(self._defaultMode.get());

    self._postInit();
  };

  var setup = function(editor) {
    if (self._autocomplete) self._addAutocompleters(editor);

    self._editor = editor;

    editor.ui.registry.addButton('wiki', {
      icon: 'new-document',
      tooltip: self._i18n.insertWikiLink,
      onAction: () => {
        self._wikiLinkDialog();
      }
    });

    editor.ui.registry.addMenuButton('attachment', {
      icon: 'browse',
      fetch: (callback) => {
        const items = self._attachmentButtonMenuItems();
        callback(items);
      }
    });

    editor.ui.registry.addToggleButton('code', {
      icon: 'sourcecode',
      tooltip: 'Code',
      onAction: () => {
        editor.execCommand('mceToggleFormat', false, 'code');
      }
    });

    RedmineWysiwygEditor._setupExtensions(editor, extensions);
  };

  var extensions = RedmineWysiwygEditor._extensions();

  var toolbar = (self._format === 'textile') ?
      'styles | bold italic underline strikethrough code forecolor backcolor removeformat | link image codesample wiki attachment | bullist numlist blockquote | alignleft aligncenter alignright | indent outdent | hr | table | undo redo | fullscreen' :
      self._htmlTagAllowed ?
      'styles | bold italic underline strikethrough code forecolor backcolor removeformat | link image codesample wiki attachment | bullist numlist blockquote | alignleft aligncenter alignright | hr | table | undo redo | fullscreen' :
      'styles | bold italic underline strikethrough code removeformat | link image codesample wiki attachment | bullist numlist blockquote | hr | table | undo redo | fullscreen';

  toolbar = RedmineWysiwygEditor._extendToolbar(toolbar, extensions);

  var isObjectResizable = (self._format === 'textile') || self._htmlTagAllowed;

  var darkModeSetting = self._darkMode ? {
    content_css: 'dark',
    skin: 'oxide-dark'
  } : {};

  tinymce.init($.extend({
    // Configurable parameters
    license_key: 'gpl',
    language: self._language,
    content_style: style,
    height: Math.max(self._jstEditorTextArea.height() + 42, 280),
    branding: false,
    plugins: [
      'redmineformat', 'link', 'image', 'lists', 'table', 'codesample',
      'fullscreen'
    ],
    menubar: false,
    toolbar: toolbar,
    browser_spellcheck: true,
    convert_urls: false,
    invalid_styles: {
      'table': 'width height',
      'tr': 'width height',
      'th': 'width height',
      'td': 'width height'
    },
    table_appearance_options: false,
    table_advtab: false,
    table_cell_advtab: false,
    table_row_advtab: false,
    table_default_styles: {},
    codesample_dialog_height: $(window).height() * 0.85,
    codesample_languages: self._codeLanguages()
  }, darkModeSetting, setting, {
    // Mandatory parameters
    target: self._visualEditor.find('div')[0],
    init_instance_callback: callback,
    setup: setup,
    toolbar_mode: 'wrap',
    indentation : '1em',
    protect: [/<notextile>/g, /<\/notextile>/g],
    invalid_elements: 'fieldset,colgroup',
    object_resizing: isObjectResizable,
    image_dimensions: isObjectResizable,
    paste_data_images: false
  }));
};

// Same data sources and syntax as Redmine's own textarea autocomplete
// (inlineAutoComplete in application-legacy.js).
RedmineWysiwygEditor.prototype._addAutocompleters = function(editor) {
  var dataSource = function(entity) {
    var rm = window.rm;

    return rm && rm.AutoComplete && rm.AutoComplete.dataSources &&
      rm.AutoComplete.dataSources[entity];
  };

  var fetcher = function(entity, toItem) {
    return function(pattern) {
      var url = dataSource(entity);

      if (!url) return Promise.resolve([]);

      return new Promise(function(resolve) {
        $.getJSON(url + encodeURIComponent(pattern))
          .done(function(data) { resolve(data.map(toItem)); })
          .fail(function() { resolve([]); });
      });
    };
  };

  var inserter = function(html) {
    return function(api, rng, value) {
      editor.selection.setRng(rng);
      editor.insertContent(html(value) + '&nbsp;');
      api.hide();
    };
  };

  var issueItem = function(issue) {
    return {type: 'autocompleteitem', value: issue.id.toString(),
      text: issue.label};
  };

  var issueLink = function(hashes) {
    return function(id) {
      return '<a class="issue">' + hashes + id + '</a>';
    };
  };

  // '##' must be registered first: TinyMCE tries triggers in registration
  // order, and '#' alone does not fire for '##' (not at start of a word).
  editor.ui.registry.addAutocompleter('redmine-issue-with-title', {
    trigger: '##',
    minChars: 1,
    columns: 1,
    fetch: fetcher('issues', issueItem),
    onAction: inserter(issueLink('##'))
  });

  editor.ui.registry.addAutocompleter('redmine-issue', {
    trigger: '#',
    minChars: 1,
    columns: 1,
    fetch: fetcher('issues', issueItem),
    onAction: inserter(issueLink('#'))
  });

  editor.ui.registry.addAutocompleter('redmine-user', {
    trigger: '@',
    minChars: 1,
    columns: 1,
    fetch: fetcher('users', function(user) {
      return {type: 'autocompleteitem', value: user.login, text: user.name};
    }),
    onAction: inserter(RedmineWysiwygEditor._mentionHtml)
  });
};

// Redmine renders '##123' as 'Tracker #123: Subject'; returns '##123' for
// such a link text, null otherwise.
RedmineWysiwygEditor._issueWithTitleRef = function(text) {
  var m = /^#/.test(text) ? null : text.match(/^.*? (#\d+\S*?): /);

  return m ? '#' + m[1] : null;
};

// Logins are limited to [a-z0-9_\-@.] by Redmine, so no escaping is needed.
RedmineWysiwygEditor._mentionHtml = function(login) {
  return '<a class="mention" data-login="' + login +
    '" contenteditable="false">@' + login + '</a>';
};

// Other plugins add toolbar buttons by pushing an extension to this list,
// whether their script is loaded before or after this one:
//
//   (window.RedmineWysiwygEditorExtensions =
//     window.RedmineWysiwygEditorExtensions || []).push({
//     toolbar: 'my_button',
//     setup: function(editor) { editor.ui.registry.addButton('my_button', {...}); }
//   });
RedmineWysiwygEditor._extensions = function() {
  var list = (typeof window !== 'undefined') ?
      window.RedmineWysiwygEditorExtensions : null;

  return Array.isArray(list) ? list : [];
};

RedmineWysiwygEditor._extendToolbar = function(toolbar, extensions) {
  var items = extensions.map(function(ext) {
    return (typeof ext.toolbar === 'string') ? ext.toolbar.trim() : '';
  }).filter(function(item) { return item !== ''; });

  return items.length ? toolbar + ' | ' + items.join(' | ') : toolbar;
};

// A failing extension must not prevent the editor from starting.
RedmineWysiwygEditor._setupExtensions = function(editor, extensions) {
  extensions.forEach(function(ext) {
    if (typeof ext.setup !== 'function') return;

    try {
      ext.setup(editor);
    } catch (e) {
      console.error('redmine_wysiwyg_editor: extension setup failed', e);
    }
  });
};

RedmineWysiwygEditor._isImageFile = function(name) {
  return /\.(jpeg|jpg|png|gif|bmp)$/i.test(name);
};

RedmineWysiwygEditor.prototype._toolbarControls = function() {
  var self = this;

  var button = {};
  var container = self._editor.editorContainer;

  $('button.tox-tbtn', container).each((index, element) => {
    button[element.dataset.mceName] = element;
  });

  return button;
};

RedmineWysiwygEditor.prototype._attachmentButtonMenuItems = function() {
  var self = this;

  var attachment = Object.keys(self._attachment).sort();

  var item = attachment.filter(function(name) {
    return RedmineWysiwygEditor._isImageFile(name);
  }).map(function(name) {
    return {
      type: 'menuitem',
      icon: 'image',
      text: name,
      onAction: () => {
        self._insertImage(name, self._attachment[name]);
      }
    };
  });

  attachment.forEach(function(name) {
    item.push({
      type: 'menuitem',
      icon: 'link',
      text: name,
      onAction: () => {
        self._insertAttachment(name);
      }
    });
  });

  return item;
};

RedmineWysiwygEditor.prototype._updateToolbar = function() {
  var self = this;

  // FIXME: Table insertion should also be disabled.
  var TARGETS =
      ['styles', 'codesample', 'numlist', 'bullist', 'blockquote', 'hr'];

  var isInTable = function(node) {
    while (node && (node.nodeName !== 'BODY')) {
      if (node.nodeName === 'TD') return true;

      node = node.parentNode;
    }

    return false;
  };

  var ctrl = self._control;
  var disabled = isInTable(self._editor.selection.getNode());

  TARGETS.forEach((x) => {
    if (!ctrl[x]) {
      // Workaround for:
      // https://github.com/taqueci/redmine_wysiwyg_editor/issues/199
      self._control = self._toolbarControls();
      ctrl = self._control;
    }

    if (ctrl[x]) {
      ctrl[x].disabled = disabled;
    } else {
      console.error(`Toolbar control not found for key: ${x}`);
    }
  });
};

RedmineWysiwygEditor.prototype._enableUpdatingToolbar = function(enabled) {
  var self = this;
  var INTERVAL = 1000;

  if (!enabled) {
    clearInterval(self._toolbarIntervalId);
    self._toolbarIntervalId = null;
  } else if (!self._toolbarIntervalId) {
    self._toolbarIntervalId =
      setInterval(function() { self._updateToolbar(); }, INTERVAL);
  }
};

RedmineWysiwygEditor._instantImageFileName = function() {
  var date = new Date();

  return date.getFullYear() +
    ('0' + (date.getMonth() + 1)).slice(-2) +
    ('0' + date.getDate()).slice(-2) +
    '-' +
    ('0' + date.getHours()).slice(-2) +
    ('0' + date.getMinutes()).slice(-2) +
    ('0' + date.getSeconds()).slice(-2) +
    '-' +
    ('00' + date.getMilliseconds()).slice(-3) +
    '.png';
};

RedmineWysiwygEditor._fileClone = function(file, name, option) {
  var clone;

  // Note File constructor is unavailable in Edge and IE.
  try {
    clone = new File([file], name, option);
  } catch (_e) {
    return null;
  }

  return clone;
};

RedmineWysiwygEditor.prototype._uploadAttachment = function(file, name) {
  var self = this;

  // Clones File object in order to go through `blob instanceof window.File`
  // in attachments.js. TinyMCE (iframe) may have its own internal class
  // (window.File).
  var clone = RedmineWysiwygEditor._fileClone(file, name, {type: file.type});

  if (clone && self._attachmentUploader(clone)) {
    self._attachmentUploading[name] = true;

    return true;
  } else {
    return false;
  }
};

RedmineWysiwygEditor.prototype._pasteEventHandler = function(e) {
  var self = this;

  var blockEventPropagation = function(event) {
    event.stopPropagation();
    event.preventDefault();
  };

  var pasteImage = function(dataTransferItem) {
    var name = RedmineWysiwygEditor._instantImageFileName();
    var file;

    // Note DataTransferItem is unavailable in Safari and IE.
    try {
      file = dataTransferItem.getAsFile();
    } catch (_e) {
      return;
    }

    self._uploadAttachment(file, name);
  };

  var data = e.clipboardData;
  var isImage;

  if (data) {
    // Browse all data.items, because of some versions (chrome and chromium)
    // return 18 data.type
    for (var i = 0; i < data.items.length; i++) {
      var blob = data.items[i].getAsFile();
      isImage = blob && (data.items[i].type.indexOf('image') >= 0);

      if (isImage) {
        blockEventPropagation(e);
        pasteImage(data.items[i]);
      } else if (data.types.length === 0) {
        // Do nothing if file is pasted.
        blockEventPropagation(e);
      }
    }
  }
  else {
    // FIXME: Please tell me how to detect image or not in IE...
    isImage = (window.clipboardData.getData('Text') === null);

    if (isImage) {
      // Can not do anything against IE.
      blockEventPropagation(e);
    }
  }
};

RedmineWysiwygEditor.prototype._dropEventHandler = function(e) {
  var self = this;

  e.stopPropagation();
  e.preventDefault();

  // Replaces special characters with '_'
  var fileName = function(name) {
    return name.replace(/["%*:<>?@[\\\]^|]/g, '_');
  };

  Array.prototype.forEach.call(e.dataTransfer.files, function(file) {
    self._uploadAttachment(file, fileName(file.name));
  });
};

RedmineWysiwygEditor.prototype._setVisualContent = function() {
  var self = this;

  var previewData = function(textarea) {
    var params = [$.param($("input[name^='attachments']"))];

    var escapeTextile = function(data) {
      return data
        .replace(/&#([1-9][0-9]*);/g, '&$$#$1;')
        .replace(/<code>\n?/g, '<code>')
        .replace(/<notextile>/g, '<$$notextile><notextile>')
        .replace(/<\/notextile>/g, '</notextile><$$/notextile>')
        .replace(/\[(\d+)\]/g, '[$$$1]')
        .replace(/^fn(\d+)\.\s/mg, 'fn$$$1. ');
    };

    var escapeMarkdown = function(data) {
      return data;
    };

    var escapeText = (self._format === 'textile') ?
        escapeTextile : escapeMarkdown;

    var name = self._oldPreviewAccess ? textarea[0].name : 'text';

    var data = {};
    data[name] =
      escapeText(textarea[0].value.replace(/\$/g, '$$$$'))
      .replace(/\{\{/g, '{$${')
      .replace(/document:/g, 'document$$:')
      .replace(/forum:/g, 'forum$$:')
      .replace(/message:/g, 'message$$:')
      .replace(/news:/g, 'news$$:')
      .replace(/(^|[\s([])@(?=[A-Za-z0-9_])/gm, '$1@$$')
      + '\n\n&nbsp;'; // Append NBSP to suppress 'Nothing to preview'

    params.push($.param(data));

    return params.join('&');
  };

  var htmlContent = function(data) {
    // FIXME: Lost if exists in PRE.
    return data
      // Markers are HTML-escaped by Redmine >= 7.0
      .replace(/&lt;(\$\/?notextile)&gt;/g, '<$1>')
      .replace(/@\$([A-Za-z0-9_\-@.]*[A-Za-z0-9_])/g, function(m, login) {
        return RedmineWysiwygEditor._mentionHtml(login);
      })
      .replace(/\$(.)/g, '$1')
      .replace(/<legend>.+<\/legend>/g, '')
      .replace(/<a name=.+?><\/a>/g, '')
      .replace(/<a href="#(?!note-\d+).+?>.+<\/a>/g, '');
  };

  // Until the preview is loaded, an empty editor says nothing about the source
  self._visualContent = '';

  $.ajax({
    type: 'POST',
    url: self._previewUrl,
    data: previewData(self._jstEditorTextArea),
    success: function(data) {
      var doc = new DOMParser().parseFromString(htmlContent(data), 'text/html');

      // Keep '##123' as typed instead of 'Tracker #123: Subject'
      $(doc.body).find('a.issue').each(function() {
        var ref = RedmineWysiwygEditor._issueWithTitleRef(this.textContent);

        if (ref) this.textContent = ref;
      });

      self._editor.setContent(doc.body.innerHTML);
      self._visualContent = self._editor.getContent();
    }
  });
};

RedmineWysiwygEditor.prototype._insertImage = function(name, id) {
  var self = this;

  if (!self._editor) return false;

  var url = self._prefix +
      ['attachments', 'download', id, encodeURIComponent(name)].join('/');

  self._editor.insertContent('<br><img src="' + url + '"><br>');
};

RedmineWysiwygEditor.prototype._insertAttachment = function(name) {
  var self = this;

  if (!self._editor) return false;

  self._editor.insertContent(' <a class="attachment">' + name + '</a> ');
};

RedmineWysiwygEditor.prototype._imageUrl = function(url) {
  var self = this;

  var encodedName = function(name) {
    return name
      .replace(/["%'*:<>?]/g, '_')
      .replace(/[ !&()+[\]]/g, function(c) {
        return '%' + c.charCodeAt(0).toString(16);
      });
  };

  var base = decodeURIComponent(url.replace(/^.+\//, ''));
  var dir = url.replace(/\/[^/]*$/, '');

  var m = dir.match(/\/attachments\/download\/(\d+)$/);
  var id = m ? parseInt(m[1]) : null;

  return (id && (self._attachment[base] === id)) ? encodedName(base) : url;
};

RedmineWysiwygEditor.prototype._gluableContent = function(content, node, glue) {
  var ELEMENT_NODE = 1;
  var TEXT_NODE = 3;

  var c = [];

  var p = node.previousSibling;
  var n = node.nextSibling;

  // No glue where Redmine's link syntax allows it (parse_redmine_links):
  // after '(', ',', '-', '[' or '>', and before punctuation that is not
  // followed by a word character, e.g. '(#123), #123.'
  if (p && (((p.nodeType === TEXT_NODE) && /[^\s(,\-[>]$|\u00a0$/.test(p.nodeValue)) ||
            ((p.nodeType === ELEMENT_NODE) && (p.nodeName !== 'BR'))))
    c.push(glue);

  c.push(content);

  if (n && (((n.nodeType === TEXT_NODE) && /^[\S\u00a0]/.test(n.nodeValue) &&
             !/^[!-/:-@[-`{-~](?![A-Za-z0-9_/])/.test(n.nodeValue)) ||
            ((n.nodeType === ELEMENT_NODE) && (n.nodeName !== 'BR'))))
      c.push(glue);

  return c.join('');
};

RedmineWysiwygEditor.prototype._setTextContent = function() {
  var self = this;

  var html = self._editor.getContent();

  // Empty content clears the source only if there was something to delete:
  // iOS fires blur before the content is loaded, and a source that has only
  // comments looks empty.
  if (html || self._visualContent) {
    var text = (self._format === 'textile') ?
        self._toTextTextile(html) :
        self._toTextMarkdown(html);

    self._jstEditorTextArea.val(text);
    self._visualContent = html;
  }
};

var gluableContent = RedmineWysiwygEditor.prototype._gluableContent;
var qq = function(str) {
  return /[\s!&(),;[\]{}]/.test(str) ? '"' + str + '"' : str;
};

RedmineWysiwygEditor._resorceLinkRule = [
  {
    key: 'issue',
    filter: function(node) {
      return (node.nodeName === 'A') && node.classList.contains('issue');
    },
    replacement: function(content, node) {
      var ref = RedmineWysiwygEditor._issueWithTitleRef(content);

      return gluableContent(ref || content, node, ' ');
    }
  }, {
    key: 'version',
    filter: function(node) {
      return (node.nodeName === 'A') && node.classList.contains('version');
    },
    replacement: function(content, node) {
      // FIXME: Does not work with 'sandbox:version:1.0.0'
      return gluableContent('version:' + qq(content), node, ' ');
    }
  }, {
    key: 'attachment',
    filter: function(node) {
      return (node.nodeName === 'A') && node.classList.contains('attachment');
    },
    replacement: function(content, node) {
      return gluableContent('attachment:' + qq(content), node, ' ');
    }
  }, {
    key: 'changeset',
    filter: function(node) {
      return (node.nodeName === 'A') && node.classList.contains('changeset');
    },
    replacement: function(content, node) {
      if (/^(\w+:)?(\w+\|)?r[1-9][0-9]*$/.test(content)) {
        return gluableContent(content, node, ' ');
      } else {
        var m = content.match(/^(\w+:)?(\w+\|)?([0-9a-f]+)$/);

        var p = m[1] || ''; // Project
        var r = m[2] || ''; // Repository

        return gluableContent(p + 'commit:' + r + m[3], node, ' ');
      }
    }
  }, {
    key: 'source',
    filter: function(node) {
      return (node.nodeName === 'A') && node.classList.contains('source');
    },
    replacement: function(content, node) {
      return gluableContent(content, node, ' ');
    }
  }, {
    key: 'project',
    filter: function(node) {
      return (node.nodeName === 'A') && node.classList.contains('project');
    },
    replacement: function(content, node) {
      return gluableContent('project:' + qq(content), node, ' ');
    }
  }, {
    key: 'user',
    filter: function(node) {
      return (node.nodeName === 'A') && node.classList.contains('user');
    },
    replacement: function(content, node) {
      var m = node.getAttribute('href').match(/\/(\d+)$/);

      return gluableContent('user#' + m[1], node, ' ');
    }
  }, {
    key: 'mention',
    filter: function(node) {
      return (node.nodeName === 'A') && node.classList.contains('mention');
    },
    replacement: function(content, node) {
      return gluableContent('@' + node.getAttribute('data-login'), node, ' ');
    }
  }, {
    key: 'note',
    filter: function(node) {
      return (node.nodeName === 'A') &&
        /^#note-\d+/.test(node.getAttribute('href'));
    },
    replacement: function(content, node) {
      return node.getAttribute('href');
    }
  }
];

RedmineWysiwygEditor.prototype._wikiLinkRule = function() {
  var self = this;

  // <a class="wiki-page" href="path/projects/PROJ/wiki/PAGE#ANCHOR">TEXT</a>
  // [[PROJ:PAGE#ANCHOR|TEXT]]
  return {
    filter: function(node) {
      return (node.nodeName === 'A') && node.classList.contains('wiki-page');
    },
    replacement: function(content, node) {
      var href = node.getAttribute('href');

      if (/^#/.test(href)) {
        return (href === content) ?
          ('[[' + href + ']]') :
          ('[[' + href + '|' + content + ']]');
      }

      var m = href.replace(/\?.+$/, '')
          .match(/\/projects\/([\w-]+)\/(?:[\w-]+)(?:\/([^,./?;:|]+)(#.+)?)?$/);

      var proj = m[1];
      var page = m[2] ? decodeURIComponent(m[2]) : null;
      var anchor = m[3] ? decodeURIComponent(m[3]) : null;

      var r = [];

      if ((proj !== self._project.key) || !page) r.push(proj + ':');
      if (page) r.push(page);
      if (anchor) r.push(anchor);
      if ((page !== content) && (proj !== content)) r.push('|' + content);

      return '[[' + r.join('') + ']]';
    }
  };
};

RedmineWysiwygEditor.prototype._toTextTextile = function(content) {
  var self = this;

  var colorRgbToHex = function(str) {
    // RedCloth does not allow CSS function.
    return str
      .replace(/rgb\((\d+),\s*(\d+),\s*(\d+)\)/g, function(s, r, g, b) {
        return '#' + [r, g, b].map(function(x) {
          return ('0' + parseInt(x).toString(16)).slice(-2);
        }).join('');
      });
  };

  var styles = function(node) {
    var attr = {};

    // Defined in redcloth3.rb
    var STYLES_RE = /^(color|width|height|border|background|padding|margin|font|float)(-[a-z]+)*:\s*((\d+%?|\d+px|\d+(\.\d+)?em|#[0-9a-f]+|[a-z]+)\s*)+$/i;

    // FIXME: Property cssText depends on the browser.
    colorRgbToHex(node.style.cssText)
      .split(/\s*;\s*/)
      .filter(function(value) {
        return STYLES_RE.test(value);
      }).forEach(function(str) {
        var val = str.split(/\s*:\s*/);

        attr[val[0]] = val[1];
      });

    return attr;
  };

  var styleAttr = function(node) {
    var attr = styles(node);

    // For image resizing
    ['width', 'height'].forEach(function(name) {
      var val = node.getAttribute(name);

      if (val) attr[name] = val + 'px';
    });

    var style = Object.keys(attr).map(function(key) {
      return key + ': ' + attr[key] + ';';
    }).sort().join(' ');

    return (style.length > 0) ? '{' + style + '}' : '';
  };

  var classAttr = function(node) {
    var classes = node.classList;

    return (classes.length > 0) ? '(' + classes.value.replace(/wiki-class-/g, '') + ')' : '';
  };

  var img = function(node) {
    var alt = node.alt ? '(' + node.alt + ')' : '';

    return '!' + styleAttr(node) + self._imageUrl(node.src) + alt + '!';
  };

  var tableCellOption = function(node) {
    var attr = [];

    if ((node.nodeName === 'TH') ||
        (node.parentNode.parentNode.nodeName === 'THEAD')) attr.push('_');

    if (node.colSpan > 1) attr.push('\\' + node.colSpan);
    if (node.rowSpan > 1) attr.push('/' + node.rowSpan);

    if (node.style.textAlign === 'center') attr.push('=');
    else if (node.style.textAlign === 'right') attr.push('>');
    else if (node.style.textAlign === 'left') attr.push('<');

    if (node.style.verticalAlign === 'top') attr.push('^');
    else if (node.style.verticalAlign === 'bottom') attr.push('~');

    var style = styleAttr(node);

    if (style.length > 0) attr.push(style);

    return (attr.length > 0) ? attr.join('') + '.' : '';
  };

  var NT = '<notextile></notextile>';

  var converters = [{
    filter: 'br',
    replacement: function(content) {
      return content + '\n';
    }
  }, {
    // Underline
    filter: function(node) {
      var name = node.nodeName;

      return (name === 'U') ||
        ((name === 'SPAN') && (node.style.textDecoration === 'underline'));
    },
    replacement: function(content, node) {
      return gluableContent('+' + styleAttr(node) + content + '+', node, NT);
    }
  }, {
    // Strike-through
    filter: function(node) {
      var name = node.nodeName;

      return (name === 'S') ||
        ((name === 'SPAN') && (node.style.textDecoration === 'line-through'));
    },
    replacement: function(content, node) {
      return gluableContent('-' + styleAttr(node) + content + '-', node, NT);
    }
  }, {
    // Span
    filter: 'span',
    replacement: function(content, node) {
      // Remove percentage value because RedCloth3 can't parse correctly.
      var attr = styleAttr(node).replace(/\s*\d+%/g, '');
      var classes = classAttr(node);

      if (((attr.length > 0) || (classes.length > 0)) &&
              (content.length > 0) &&
              (node.parentNode.nodeName !== 'SPAN')) {
        return gluableContent('%' + classes + attr + content + '%', node, NT);
      } else {
        return content;
      }
    }
  }, {
    // Bold
    filter: ['strong', 'b', 'mark'],
    replacement: function(content, node) {
      return gluableContent('*' + styleAttr(node) + content + '*', node, NT);
    }
  }, {
    // Italic
    filter: ['em', 'q'],
    replacement: function(content, node) {
      return gluableContent('_' + styleAttr(node) + content + '_', node, NT);
    }
  }, {
    // Image
    filter: 'img',
    replacement: function(content, node) {
      return gluableContent(img(node), node, ' ');
    }
  }, {
    // Image link
    filter: function(node) {
      return (node.nodeName === 'A') && node.firstChild &&
        (node.firstChild.nodeName === 'IMG');
    },
    replacement: function(content, node) {
      return gluableContent(img(node.firstChild) + ':' + node.href, node, ' ');
    }
  }, {
    // Anchor
    filter: function(node) {
      return (node.nodeName === 'A') && (node.textContent.length === 0);
    },
    replacement: function() {
      return '';
    }
  }, self._wikiLinkRule(), {
    // Link
    filter: function(node) {
      return (node.nodeName === 'A') && node.getAttribute('href');
    },
    replacement: function(content, node) {
      var href = node.getAttribute('href');

      var isAutoLink = href &&
          ((href === 'mailto:' + content) ||
           (/^(http|https|ftp|ftps):/.test(href) &&
            ((href === content) || (href === content + '/'))));

      if (isAutoLink && !node.title) {
        return gluableContent(content, node, ' ');
      } else {
        var titlePart = node.title ? ' (' + node.title + ')' : '';
        var c = '"' + content +  titlePart + '":' + href;

        return gluableContent(c, node, NT);
      }
    }
  } , {
    // Abbrev
    filter: 'abbr',
    replacement: function(content, node) {
      return content + '(' + node.title + ')';
    }
  }, {
    // Line
    filter: 'hr',
    replacement: function() {
      return '---';
    }
  }, {
    // Code
    filter: ['code', 'kbd', 'samp', 'tt', 'var'],
    replacement: function(content, node) {
      return (node.parentNode.nodeName === 'PRE') ?
        content : '@' + content + '@';
    }
  }, {
    // Preformatted
    filter: 'pre',
    replacement: function(content, node) {
      if (node.firstChild && (node.firstChild.nodeName === 'CODE')) {
        var code = node.firstChild.className;
        var lang = node.className.match(/language-(\S+)/);

        var klass = code ? code :
            lang ? lang[1] : null;

        var attr = klass ? ' class="' + klass + '"' : '';

        return '\n\n<pre><code' + attr + '>\n' +
          content.replace(/\s?$/, '\n') + '</code></pre>\n\n';
      }
      else {
        return '\n\n<pre>\n' + content + '</pre>\n\n';
      }
    }
  }, {
    // Quote
    filter: 'blockquote',
    replacement: function(content) {
      return content.trim().replace(/\n\n\n+/g, '\n\n').replace(/^/mg, '> ');
    }
  }, {
    // Table
    filter: ['table'],
    replacement: function(content, node) {
      var style = styleAttr(node);
      var attr = (style.length > 0) ? 'table' + style + '.\n' : '';

      return attr + content + '\n';
    }
  }, {
    // Table
    filter: ['thead', 'tbody', 'tfoot'],
    replacement: function(content) {
      return content;
    }
  }, {
    // Table
    filter: 'tr',
    replacement: function(content, node) {
      var style = styleAttr(node);
      var attr = (style.length > 0) ? style + '. ' : '';

      return attr + '|' + content + '\n';
    }
  }, {
    // Table
    filter: ['th', 'td'],
    replacement: function(content, node) {
      return tableCellOption(node) + ' ' +
        content.replace(/\n\n+/g, '\n') + ' |';
    }
  }, {
    // Paragraph in table
    filter: function(node) {
      return (node.nodeName === 'P') && ($(node).closest('table').length > 0);
    },
    replacement: function(content) {
      return content;
    }
  }, {
    // Block
    filter: [
      'div', 'address', 'article', 'aside', 'footer', 'header', 'nav',
      'section', 'dl', 'dt', 'figcaption', 'figure', 'label', 'legend',
      'option', 'progress', 'textarea', 'dialog', 'summary', 'center'
    ],
    replacement: function(content) {
      return content + '\n\n';
    }
  }, {
    // Content
    filter: [
      'hgroup', 'dd', 'main', 'bdi', 'bdo', 'cite', 'data', 'dfn',
      'ruby', 'small', 'time', 'audio', 'track', 'video', 'picture', 'caption',
      'button', 'datalist', 'fieldset', 'form', 'meter', 'optgroup', 'select',
      'details', 'big'
    ],
    replacement: function(content) {
      return content;
    }
  }, {
    // None
    filter: [
      'rp', 'rt', 'rtc', 'wbr', 'area', 'map', 'embed', 'object', 'param',
      'source', 'canvas', 'noscript', 'script', 'input', 'output'
    ],
    replacement: function() {
      return '';
    }
  }];

  return toTextile(content, {
    converters: RedmineWysiwygEditor._resorceLinkRule.concat(converters),
    ignorePotentialOlTriggers: true
  });
};

RedmineWysiwygEditor.prototype._toTextMarkdown = function(content) {
  var self = this;

  if (!self._markdown) self._markdown = self._initMarkdown();

  return self._markdown.turndown(content);
};

RedmineWysiwygEditor.prototype._initMarkdown = function() {
  var self = this;

  var turndownService = new TurndownService({
    headingStyle: 'atx'
  });

  // Overrides the method to disable escaping.
  turndownService.escape = function(string) {
    return string;
  };

  if (self._format === 'common_mark')
    turndownService.use(turndownPluginGfm.gfm);
  else
    turndownService.use(turndownPluginGfm.tables);

  RedmineWysiwygEditor._resorceLinkRule.forEach(function(x) {
    turndownService.addRule(x.key, x);
  });

  turndownService.addRule('wiki', self._wikiLinkRule());

  turndownService.addRule('br', {
    // Suppress appending two spaces at the end of the line.
    filter: 'br',
    replacement: function(content, node) {
      return ($(node).closest('table').length > 0) ?
        (self._htmlTagAllowed ? '<br>' : ' ') : '\n';
    }
  }).addRule('div', {
    filter: function(node) {
      return (node.nodeName === 'DIV') && node.style.cssText.length;
    },
    replacement: function(content, node) {
      return '<div style="' + node.style.cssText + '">\n' + content +
        '\n</div>\n';
    }
  }).addRule('p', {
    filter: function(node) {
      return (node.nodeName === 'P') && node.style.cssText.length;
    },
    replacement: function(content, node) {
      return '<p style="' + node.style.cssText + '">' + content + '</p>\n';
    }
  }).addRule('span', {
    filter: function(node) {
      return (node.nodeName === 'SPAN') && node.style.cssText.length;
    },
    replacement: function(content, node) {
      return '<span style="' + node.style.cssText + '">' + content + '</span>';
    }
  }).addRule('bold', {
    filter: ['strong', 'mark'],
    replacement: function(content) {
      return '**' + content + '**';
    }
  }).addRule('italic', {
    filter: ['em', 'q'],
    replacement: function(content) {
      return '*' + content + '*';
    }
  }).addRule('underline', {
    filter: function(node) {
      var name = node.nodeName;

      return (name === 'U') || (name === 'INS') ||
        ((name === 'SPAN') && (node.style.textDecoration === 'underline'));
    },
    replacement: function(content) {
      return '_' + content + '_';
    }
  }).addRule('strikethrough', {
    filter: function(node) {
      var name = node.nodeName;

      return (name === 'S') || (name === 'DEL') ||
        ((name === 'SPAN') && (node.style.textDecoration === 'line-through'));
    },
    replacement: function(content) {
      return '~~' + content + '~~';
    }
  }).addRule('del', {
    filter: 'del',
    replacement: function(content) {
      return '~~' + content + '~~';
    }
  }).addRule('code', {
    filter: ['kbd', 'samp', 'tt', 'var'],
    replacement: function(content) {
      return '`' + content + '`';
    }
  }).addRule('a', {
    filter: function(node) {
      var content = node.textContent;
      var href = node.getAttribute('href');

      return (node.nodeName === 'A') && href &&
        ((href === 'mailto:' + content) ||
         (/^(http|https|ftp|ftps):/.test(href) &&
          ((href === content) || (href === content + '/'))));
    },
    replacement: function(content, node) {
      return self._gluableContent(content, node, ' ');
    }
  }).addRule('table', {
    filter: 'table',
    replacement: function(content) {
      return content;
    }
  }).addRule('pTable', {
    // Paragraph in table
    filter: function(node) {
      return (node.nodeName === 'P') && ($(node).closest('table').length > 0);
    },
    replacement: function(content) {
      return content;
    }
  }).addRule('pre', {
    filter: 'pre',
    replacement: function(content, node) {
      var lang = node.className.match(/language-(\S+)/);

      var klass = lang ? lang[1] : null;

      var opt = klass ? ' ' + klass : '';

      return '~~~' + opt + '\n' + content.replace(/\n?$/, '\n') + '~~~\n\n';
    }
  }).addRule('blockquote', {
    filter: 'blockquote',
    replacement: function(content) {
      return content.trim().replace(/\n\n\n+/g, '\n\n').replace(/^/mg, '> ');
    }
  }).addRule('img', {
    filter: 'img',
    replacement: function(content, node) {
      return (self._htmlTagAllowed && (node.getAttribute('width') ||
                                       node.getAttribute('height'))) ?
        node.outerHTML :
        '![' + node.alt + '](' + self._imageUrl(node.src) + ')';
    }
  }).addRule('block', {
    filter: [
      'address', 'article', 'aside', 'footer', 'header', 'nav',
      'section', 'dl', 'dt', 'figcaption', 'figure', 'label', 'legend',
      'option', 'progress', 'textarea', 'dialog', 'summary', 'center'
    ],
    replacement: function(content) {
      return content + '\n\n';
    }
  }).addRule('content', {
    filter: [
      'hgroup', 'dd', 'main', 'bdi', 'bdo', 'cite', 'data', 'dfn',
      'ruby', 'small', 'time', 'audio', 'track', 'video', 'picture', 'caption',
      'button', 'datalist', 'fieldset', 'form', 'meter', 'optgroup', 'select',
      'details', 'big', 'abbr'
    ],
    replacement: function(content) {
      return content;
    }
  }).addRule('none', {
    filter: [
      'rp', 'rt', 'rtc', 'wbr', 'area', 'map', 'embed', 'object', 'param',
      'source', 'canvas', 'noscript', 'script', 'output'
    ],
    replacement: function() {
      return '';
    }
  }).keep(['sup', 'sub']);

  return turndownService;
};

RedmineWysiwygEditor.prototype._setPreview = function() {
  var self = this;

  var previewData = function(textarea) {
    var params = [$.param($("input[name^='attachments']"))];

    var name = self._oldPreviewAccess ? textarea[0].name : 'text';

    var data = {};
    data[name] = textarea[0].value + ' ';

    params.push($.param(data));

    return params.join('&');
  };

  self._preview.css('min-height', self._visualEditor.height());

  $.ajax({
    type: 'POST',
    url: self._previewUrl,
    data: previewData(self._jstEditorTextArea),
    success: function(data) {
      self._preview.html(data);
    }
  });
};

RedmineWysiwygEditor.prototype._codeLanguages = function() {
  var self = this;
  var languages = window.userHlLanguages
    ? window.userHlLanguages // Redmine 4.2+
    : self._oldPreviewAccess ? [
      // CodeRay (Redmine 3)
      'c', 'cpp', 'clojure', 'css', 'delphi', 'diff', 'erb', 'go', 'groovy',
      'haml', 'html', 'java', 'javascript', 'json', 'lua', 'php', 'python',
      'ruby', 'sass', 'sql', 'taskpaper', 'text', 'xml', 'yaml'
    ] : [
      // Rouge (Redmine 4)
      'c', 'cpp', 'csharp', 'css', 'diff', 'go', 'groovy', 'html', 'java',
      'javascript', 'objc', 'perl', 'php', 'python', 'r', 'ruby', 'sass',
      'scala', 'shell', 'sql', 'swift', 'xml', 'yaml',
    ];

  return languages.reduce(function (codeLanguages, value) {
    codeLanguages.push({ text: value, value: value});
    return codeLanguages;
  }, []);
};

RedmineWysiwygEditor.prototype._attachmentCallback = function(name, id) {
  var self = this;

  if (self._attachmentUploading[name]) {
    if (RedmineWysiwygEditor._isImageFile(name)) {
      self._insertImage(name, id);
    } else {
      self._insertAttachment(name);
    }

    self._attachmentUploading[name] = false;
  }
};

RedmineWysiwygEditor.prototype._wikiLinkDialog = function() {
  var self = this;

  var insertLink = (data) => {
    var proj = data.project;
    var page = data.page;
    var text = data.text || ((page !== '?') ? page : proj);

    var h = ['projects', proj, 'wiki'];

    if (page !== '?') h.push(encodeURIComponent(page));

    var href = self._prefix + h.join('/');
    var c = '<a class="wiki-page" href="' + href + '">' +
        text.replace(/_/g, ' ') + '</a>';

    self._editor.insertContent(c);
  };

  var openDialog = function(key) {
    var arg = {
      title: self._i18n.insertWikiLink,
      body: {
        type: 'panel',
        items: [
          {
            type: 'listbox',
            name: 'project',
            label: self._i18n.project,
            items: self._cache.wiki.project
          }, {
            type: 'listbox',
            name: 'page',
            label: self._i18n.page,
            items: self._cache.wiki.page[key]
          }, {
            type: 'input',
            name: 'text',
            label: self._i18n.text,
          }
        ]
      },
      buttons: [
        {
          type: 'cancel',
          name: 'closeButton',
          text: 'Cancel'
        }, {
          type: 'submit',
          name: 'submitButton',
          text: 'OK',
          buttonType: 'primary'
        }
      ],
      initialData: {
        project: key
      },
      onChange: (api, detail) => {
        if (detail.name == 'project') {
          createDialog(api.getData().project);
          api.close();
        }
      },
      onSubmit: (api) => {
        insertLink(api.getData());
        api.close();
      }
    };

    self._editor.windowManager.open(arg);
  };

  var createDialog = function(key) {
    if (self._cache.wiki.page[key]) {
      openDialog(key);
    } else {
      var url = self._prefix + 'editor/projects/' + key + '/wikis';

      $.getJSON(url, {}).done(function(data) {
        var p = [{text: self._i18n.mainPage, value: '?'}];

        data.forEach(function(x) {
          p.push({text: x.title.replace(/_/g, ' '), value: x.title});
        });

        self._cache.wiki.page[key] = p;

        openDialog(key);
      });
    }
  };

  if (self._cache.wiki) {
    createDialog(self._project.key || self._cache.wiki.project[0].value);
  } else {
    var url = self._prefix + 'editor/projects';

    $.getJSON(url, {}).done(function(data) {
      var p = data.map(function(x) {
        return {text: x.name, value: x.identifier};
      }).sort(function(a, b) {
        return a.text.toUpperCase() > b.text.toUpperCase();
      });

      self._cache.wiki = {project: p, page: {}};

      createDialog(self._project.key || p[0].value);
    });
  }
};

RedmineWysiwygEditor.prototype._setChanged = function() {
  var self = this;

  // Warn before leaving page with unsaved changes.
  self._jstEditorTextArea.data('changed', 'changed');
};

return RedmineWysiwygEditor;
}));
