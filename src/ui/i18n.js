// Bilingual dictionary (English default, live Vietnamese toggle) for Leafpath UI.

export const DICT = {
  en: {
    brand: 'Leafpath',
    tagline: 'Living Watercolor Exploration',
    loading: {
      boot: 'Awakening the living world...',
      assets: 'Loading watercolor models & textures...',
      terrain: 'Weaving endless terrain...',
      forest: 'Planting swaying forests & meadows...',
      book: 'Preparing world ground canvas...',
      trees: 'Arranging trees & grass around spawn...',
      shaders: 'Compiling visual shaders...',
      firstFrame: 'Warming the first frame...',
      ready: 'Ready to wander!',
      failed: 'Unable to initialize Leafpath',
      unknownErr: 'Unknown WebGL error',
      reload: 'Reload Page',
    },
    menu: {
      continue: 'Continue',
      newGame: 'New Game',
      load: 'Load',
      settings: 'Settings',
      help: 'Help',
      back: 'Back',
      resume: 'Resume',
      quitToMenu: 'Quit to Main Menu',
      pausedTitle: 'Paused',
      pausedSubtitle: 'Rendering paused to save power',
      continueMeta: '{biome} · {cells} tiles',
      noSaveYet: 'No saved journey yet',
      musicOn: 'Music: On',
      musicOff: 'Music: Off',
      musicPrompt: 'Click to enable music',
    },
    load: {
      title: 'Saved Journeys',
      empty: 'No saved journeys found. Start a New Game to begin exploring.',
      loadBtn: 'Load',
      deleteBtn: 'Delete',
      confirmDelete: 'Confirm?',
      cancelBtn: 'Cancel',
      journeyPrefix: 'Journey',
      explored: '{n} explored',
      playtime: 'Time {t}',
      activeTag: 'Current',
    },
    biomes: {
      heartland: 'Heartland',
      desert: 'Desert',
      snow: 'Snowfield',
      blossom: 'Blossom Grove',
      pinewood: 'Pinewood',
    },
    settings: {
      title: 'Settings',
      audioTitle: 'Audio',
      muteAll: 'Mute All Audio',
      masterVol: 'Master Volume',
      musicEnabled: 'Background Music',
      musicVol: 'Music Volume',
      sfxVol: 'Nature & Leaf SFX',
      graphicsTitle: 'Graphics',
      quality: 'Quality Preset',
      qualityLow: 'Low',
      qualityMed: 'Medium',
      qualityHigh: 'High',
      shadows: 'Shadows',
      postFx: 'Post-Processing',
      dof: 'Depth of Field',
      showFps: 'Show FPS Counter',
      generalTitle: 'General',
      language: 'Language',
      freecam: 'Free Camera Orbit / Zoom',
      smartHints: 'Smart Contextual Hints',
    },
    help: {
      title: 'How to Explore',
      intro: 'Wander freely as Konoha, a living leaf spirit drifting across an endless watercolor world.',
      controls: [
        ['WASD / Arrows', 'Move across the world'],
        ['Left Click / Drag', 'Plant a guiding sprout to walk toward'],
        ['Shift (Hold >3s)', 'Sprint & trigger whirlwind Boost (+15%)'],
        ['Ctrl (Tap)', 'Toggle gentle stroll speed'],
        ['Space', 'Jump (Hold in air to glide)'],
        ['T', 'Toggle auto-spawn Leaf Creatures when idle'],
        ['R', 'Summon / Recall Leaf Creatures manually'],
        ['Tab', 'Control a Leaf Creature (L-Click lock · M-Click unlock · Esc return)'],
        ['O / L', 'Cycle leaf mound style / Trigger 2D leaf art'],
        ['P', 'Toggle FreeCam Orbit / Zoom (Default: On)'],
        ['M', 'Open / Close World Map'],
        ['V', 'Switch camera angle'],
        ['N', 'Toggle Day / Night'],
        ['Esc', 'Return to Konoha (if controlling creature) / Pause'],
      ],
    },
    toast: {
      controlKonoha: 'Controlling Konoha · [WASD] move · [Tab] switch',
      controlLeafkin: 'Controlling {name} · [Left Click] lock · [Middle Click] free cursor · [Space] jump · [Esc] return',
      controlButterfly: 'Controlling {name} · [Left Click] lock · [Middle Click] free cursor · Hold [Space] fly · [Esc] return',
      controlBird: 'Controlling {name} · [Left Click] lock · [Middle Click] free cursor · Hold [Space] soar · [Esc] return',
      autoKinOn: 'Auto-spawn Leaf Creatures: ON (idle >7.5s)',
      autoKinOff: 'Auto-spawn Leaf Creatures: OFF',
      manualKinSpawn: 'Summoned Leaf Creatures ({n} active)',
      manualKinRecall: 'Recalled Leaf Creatures back into Konoha',
      manualKinLow: 'Need at least 18% leaves to summon Leaf Creatures',
      freecamOn: 'FreeCam: ON · Right/Mid-drag orbit · Wheel zoom',
      freecamOff: 'FreeCam: OFF · Camera reset',
    },
    hud: {
      konoha: 'Konoha',
      boostReady: 'Whirlwind Boost +{pct}%',
      boostCharging: 'Charging wind...',
      wet: 'Damp {pct}%',
      absorbing: 'Gathering leaves',
      creaturesCount: '{n} kin',
      leavesLow: 'Leaves low',
      hints: {
        airGlide: 'Hold [Space] in mid-air to spread leaf wings and glide gently',
        moveJump: 'Press [Space] to leap — hold in mid-air to glide',
        moveBoost: 'Hold [Shift] while running for 3s to ignite Whirlwind Boost',
        lowLeaves: 'Leaves are thinning — drift beneath a tree to gather more',
        idleTab: 'Leaf Creatures awakened — press [Tab] to take control',
        idleSummon: 'Press [R] to summon/recall Leaf Creatures, or [T] for auto-spawn',
        idleArt: 'Resting in a pile — try [O] to reshape or [L] for 2D leaf art',
        exploreMap: 'Press [M] for the world map, or [V] to change camera view',
      },
    },
    map: {
      close: 'Close Map (M / Esc)',
      recenter: 'Center on Konoha',
      zoomIn: 'Zoom In',
      zoomOut: 'Zoom Out',
    },
  },
  vi: {
    brand: 'Leafpath',
    tagline: 'Hành Trình Màu Nước Sống Động',
    loading: {
      boot: 'Đang đánh thức thế giới màu nước...',
      assets: 'Đang tải mô hình & chất liệu màu nước...',
      terrain: 'Đang dệt địa hình vô tận...',
      forest: 'Đang trồng rừng cây & thảm cỏ...',
      book: 'Đang chuẩn bị bề mặt thế giới...',
      trees: 'Đang sắp xếp cây cối quanh điểm xuất phát...',
      shaders: 'Đang biên dịch shader đồ họa...',
      firstFrame: 'Đang khởi tạo khung hình đầu tiên...',
      ready: 'Sẵn sàng khám phá!',
      failed: 'Không thể khởi tạo trò chơi',
      unknownErr: 'Lỗi WebGL không xác định',
      reload: 'Tải lại trang',
    },
    menu: {
      continue: 'Tiếp tục',
      newGame: 'Chơi mới',
      load: 'Tải hành trình',
      settings: 'Cài đặt',
      help: 'Hướng dẫn',
      back: 'Quay lại',
      resume: 'Tiếp tục chơi',
      quitToMenu: 'Về màn hình chính',
      pausedTitle: 'Tạm dừng',
      pausedSubtitle: 'Đã dừng render để tiết kiệm GPU',
      continueMeta: '{biome} · {cells} ô',
      noSaveYet: 'Chưa có hành trình đã lưu',
      musicOn: 'Nhạc nền: Bật',
      musicOff: 'Nhạc nền: Tắt',
      musicPrompt: 'Nhấn để bật nhạc nền',
    },
    load: {
      title: 'Hành trình đã lưu',
      empty: 'Chưa có bản lưu nào. Hãy chọn Chơi mới để bắt đầu khám phá.',
      loadBtn: 'Tải',
      deleteBtn: 'Xóa',
      confirmDelete: 'Xác nhận?',
      cancelBtn: 'Hủy',
      journeyPrefix: 'Hành trình',
      explored: '{n} vùng',
      playtime: 'Chơi {t}',
      activeTag: 'Hiện tại',
    },
    biomes: {
      heartland: 'Đồng bằng',
      desert: 'Sa mạc',
      snow: 'Vùng tuyết',
      blossom: 'Rừng anh đào',
      pinewood: 'Rừng thông',
    },
    settings: {
      title: 'Cài đặt',
      audioTitle: 'Âm thanh',
      muteAll: 'Tắt toàn bộ âm thanh',
      masterVol: 'Âm lượng tổng',
      musicEnabled: 'Nhạc nền',
      musicVol: 'Âm lượng nhạc',
      sfxVol: 'Âm thanh lá & thiên nhiên',
      graphicsTitle: 'Đồ họa',
      quality: 'Mức đồ họa',
      qualityLow: 'Thấp',
      qualityMed: 'Trung bình',
      qualityHigh: 'Cao',
      shadows: 'Đổ bóng',
      postFx: 'Hiệu ứng hậu kỳ',
      dof: 'Độ sâu trường ảnh (DoF)',
      showFps: 'Hiện bộ đếm FPS',
      generalTitle: 'Chung',
      language: 'Ngôn ngữ',
      freecam: 'Camera tự do (cuộn / chuột phải)',
      smartHints: 'Gợi ý HUD thông minh',
    },
    help: {
      title: 'Hướng dẫn cơ bản',
      intro: 'Tự do phiêu lưu cùng tinh linh lá Konoha qua các vùng đất màu nước bất tận.',
      controls: [
        ['WASD / Mũi tên', 'Di chuyển quanh thế giới'],
        ['Chuột trái / Kéo', 'Gieo mầm dẫn đường để tự bước tới'],
        ['Giữ Shift (>3s)', 'Chạy nhanh & kích hoạt Boost xoáy gió (+15%)'],
        ['Nhấn Ctrl', 'Bật / tắt đi dạo chậm'],
        ['Space', 'Nhảy (Giữ trên không để lướt)'],
        ['T', 'Bật / tắt tự tách Sinh Vật Lá khi đứng yên'],
        ['R', 'Gọi / Thu Sinh Vật Lá thủ công'],
        ['Tab', 'Đổi lái Sinh Vật Lá (Chuột trái khóa · Lăn giữa thả · Esc về)'],
        ['O / L', 'Đổi kiểu đống lá / Tạo biểu cảm & động vật lá 2D'],
        ['P', 'Bật / tắt Camera tự do (Mặc định: Bật)'],
        ['M', 'Mở / đóng Bản đồ thế giới'],
        ['V', 'Đổi góc nhìn camera'],
        ['N', 'Chuyển Ngày / Đêm'],
        ['Esc', 'Về lại Konoha (khi đang lái Sinh Vật) / Tạm dừng'],
      ],
    },
    toast: {
      controlKonoha: 'Đang lái Konoha · [WASD] di chuyển · [Tab] đổi lái',
      controlLeafkin: 'Đang lái {name} · [Chuột trái] khóa · [Lăn giữa] thả chuột · [Space] nhảy · [Esc] về',
      controlButterfly: 'Đang lái {name} · [Chuột trái] khóa · [Lăn giữa] thả chuột · Giữ [Space] bay · [Esc] về',
      controlBird: 'Đang lái {name} · [Chuột trái] khóa · [Lăn giữa] thả chuột · Giữ [Space] sải cánh · [Esc] về',
      autoKinOn: 'Tự tách Sinh Vật Lá khi đứng yên: BẬT',
      autoKinOff: 'Tự tách Sinh Vật Lá khi đứng yên: TẮT',
      manualKinSpawn: 'Đã gọi Sinh Vật Lá ({n} sinh vật)',
      manualKinRecall: 'Đã thu Sinh Vật Lá trở về Konoha',
      manualKinLow: 'Cần tối thiểu 18% lá để gọi Sinh Vật Lá',
      freecamOn: 'Camera tự do: BẬT · Giữ chuột phải/giữa xoay · Cuộn zoom',
      freecamOff: 'Camera tự do: TẮT · Đã đặt lại góc nhìn',
    },
    hud: {
      konoha: 'Konoha',
      boostReady: 'Boost xoáy +{pct}%',
      boostCharging: 'Đang tích gió...',
      wet: 'Ướt {pct}%',
      absorbing: 'Đang hút lá',
      creaturesCount: '{n} sinh vật',
      leavesLow: 'Lá đang thưa',
      hints: {
        airGlide: 'Giữ [Space] trên không để bung dù lá lướt êm',
        moveJump: 'Nhấn [Space] để nhảy — giữ trên không để lướt gió',
        moveBoost: 'Giữ [Shift] chạy quá 3 giây để kích hoạt Boost xoáy gió',
        lowLeaves: 'Lá đang thưa — ghé dưới tán cây để hút thêm lá mới',
        idleTab: 'Sinh Vật Lá đã thức giấc — nhấn [Tab] để nhập vai điều khiển',
        idleSummon: 'Nhấn [R] gọi/thu Sinh Vật Lá, hoặc [T] bật/tắt tự tách',
        idleArt: 'Đang nghỉ ngơi — thử [O] đổi dáng đống lá hoặc [L] vẽ hình lá 2D',
        exploreMap: 'Nhấn [M] mở bản đồ hành trình hoặc [V] đổi góc nhìn',
      },
    },
    map: {
      close: 'Đóng bản đồ (M / Esc)',
      recenter: 'Về vị trí Konoha',
      zoomIn: 'Phóng to',
      zoomOut: 'Thu nhỏ',
    },
  },
};

export function createI18n(initialLang = 'en') {
  let lang = DICT[initialLang] ? initialLang : 'en';
  const listeners = new Set();

  function syncDocLang() {
    if (typeof document !== 'undefined' && document.documentElement) {
      document.documentElement.lang = lang;
    }
  }
  syncDocLang();

  function get(path, vars = null) {
    const parts = path.split('.');
    let cur = DICT[lang];
    for (const p of parts) {
      if (cur && typeof cur === 'object' && p in cur) cur = cur[p];
      else { cur = undefined; break; }
    }
    if (cur === undefined) {
      cur = DICT.en;
      for (const p of parts) {
        if (cur && typeof cur === 'object' && p in cur) cur = cur[p];
        else { cur = path; break; }
      }
    }
    if (typeof cur === 'string' && vars) {
      return cur.replace(/\{(\w+)\}/g, (_, k) => (k in vars ? String(vars[k]) : `{${k}}`));
    }
    return cur;
  }

  return {
    get lang() { return lang; },
    setLang(next) {
      const normalized = DICT[next] ? next : 'en';
      if (normalized === lang) return;
      lang = normalized;
      syncDocLang();
      for (const fn of listeners) fn(lang);
    },
    t: get,
    onChange(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
  };
}
