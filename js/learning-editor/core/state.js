export const state = {
    currentUser: null,
    currentBook: null,
    currentPages: [],
    currentPageId: null,

    saveTimer: null,
    saveChain: Promise.resolve(),
    isDirty: false,
    isSaving: false,

    savedRange: null,
    savedSelection: null,
    activeImage: null,
    selectedImages: new Set(),
    imageDragState: null,
    guideElements: [],
    activeObject: null,
    objectGesture: null,
    lastSearchIndex: 0,
    furiganaArmed: false,
    furiganaTimer: null,
    multiSelectedItems: new Set(),
    marqueeState: null
};