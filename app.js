// ===== Item Tracker App =====
// A simple web app to track items for selling, buying, or giving away

(function() {
    'use strict';

    // ===== State =====
    let state = {
        lists: [],
        currentListId: null,
        currentFilter: 'all',
        isViewingShared: false,
        sharedListData: null,
        allowSharedEdit: true
    };

    // ===== DOM Elements =====
    const elements = {
        // Containers
        listsContainer: document.getElementById('lists-container'),
        itemsContainer: document.getElementById('items-container'),
        emptyState: document.getElementById('empty-state'),
        listView: document.getElementById('list-view'),
        sharedBanner: document.getElementById('shared-banner'),
        
        // Inputs
        listTitle: document.getElementById('list-title'),
        itemName: document.getElementById('item-name'),
        itemPrice: document.getElementById('item-price'),
        itemTag: document.getElementById('item-tag'),
        customTag: document.getElementById('custom-tag'),
        newListName: document.getElementById('new-list-name'),
        shareLink: document.getElementById('share-link'),
        allowEdit: document.getElementById('allow-edit'),
        
        // Buttons
        newListBtn: document.getElementById('new-list-btn'),
        createFirstListBtn: document.getElementById('create-first-list-btn'),
        addItemBtn: document.getElementById('add-item-btn'),
        shareBtn: document.getElementById('share-btn'),
        deleteListBtn: document.getElementById('delete-list-btn'),
        copyLinkBtn: document.getElementById('copy-link-btn'),
        saveSharedBtn: document.getElementById('save-shared-btn'),
        exitSharedBtn: document.getElementById('exit-shared-btn'),
        
        // Modals
        shareModal: document.getElementById('share-modal'),
        newListModal: document.getElementById('new-list-modal'),
        closeShareModal: document.getElementById('close-share-modal'),
        closeNewListModal: document.getElementById('close-new-list-modal'),
        cancelNewList: document.getElementById('cancel-new-list'),
        confirmNewList: document.getElementById('confirm-new-list'),
        
        // Summary
        itemCount: document.getElementById('item-count'),
        totalItems: document.getElementById('total-items'),
        totalValue: document.getElementById('total-value'),
        
        // Toast
        toast: document.getElementById('toast')
    };

    // ===== Tag Configuration =====
    const tagConfig = {
        sell: { label: '🏷️ Sell', class: 'sell' },
        giveaway: { label: '🎁 Give Away', class: 'giveaway' },
        buy: { label: '🛒 To Buy', class: 'buy' },
        keep: { label: '📦 Keep', class: 'keep' }
    };

    // ===== Utility Functions =====
    function generateId() {
        return Date.now().toString(36) + Math.random().toString(36).substr(2);
    }

    function formatPrice(price) {
        if (price === null || price === undefined || price === '') return '';
        return '$' + parseFloat(price).toFixed(2);
    }

    function showToast(message, duration = 3000) {
        const toastMessage = elements.toast.querySelector('.toast-message');
        toastMessage.textContent = message;
        elements.toast.classList.remove('hidden');
        
        setTimeout(() => {
            elements.toast.classList.add('hidden');
        }, duration);
    }

    // ===== LocalStorage =====
    function saveToStorage() {
        localStorage.setItem('itemTrackerLists', JSON.stringify(state.lists));
    }

    function loadFromStorage() {
        const stored = localStorage.getItem('itemTrackerLists');
        if (stored) {
            state.lists = JSON.parse(stored);
        }
    }

    // ===== URL Sharing =====
    function encodeListData(list, allowEdit) {
        const data = {
            ...list,
            editable: allowEdit
        };
        const jsonString = JSON.stringify(data);
        return btoa(encodeURIComponent(jsonString));
    }

    function decodeListData(encoded) {
        try {
            const jsonString = decodeURIComponent(atob(encoded));
            return JSON.parse(jsonString);
        } catch (e) {
            console.error('Failed to decode shared list:', e);
            return null;
        }
    }

    function generateShareLink() {
        const list = getCurrentList();
        if (!list) return '';
        
        const allowEdit = elements.allowEdit.checked;
        const encoded = encodeListData(list, allowEdit);
        const baseUrl = window.location.origin + window.location.pathname;
        return `${baseUrl}?list=${encoded}`;
    }

    function checkForSharedList() {
        const urlParams = new URLSearchParams(window.location.search);
        const sharedData = urlParams.get('list');
        
        if (sharedData) {
            const listData = decodeListData(sharedData);
            if (listData) {
                state.isViewingShared = true;
                state.sharedListData = listData;
                state.allowSharedEdit = listData.editable !== false;
                displaySharedList(listData);
            }
        }
    }

    function displaySharedList(listData) {
        elements.sharedBanner.classList.remove('hidden');
        elements.emptyState.classList.add('hidden');
        elements.listView.classList.remove('hidden');
        
        // Hide sidebar for shared view on mobile
        document.querySelector('.sidebar').style.display = 'none';
        document.querySelector('.main-content').style.gridTemplateColumns = '1fr';
        
        // Set list title
        elements.listTitle.value = listData.name;
        elements.listTitle.disabled = !state.allowSharedEdit;
        
        // Render items
        renderItems(listData.items || []);
        updateSummary(listData.items || []);
        
        // Hide add form if not editable
        if (!state.allowSharedEdit) {
            document.querySelector('.add-item-form').style.display = 'none';
        }
    }

    function updateSharedUrl() {
        if (!state.isViewingShared || !state.allowSharedEdit) return;
        
        const encoded = encodeListData(state.sharedListData, state.allowSharedEdit);
        const baseUrl = window.location.origin + window.location.pathname;
        const newUrl = `${baseUrl}?list=${encoded}`;
        
        window.history.replaceState({}, '', newUrl);
    }

    // ===== List Management =====
    function createList(name) {
        const list = {
            id: generateId(),
            name: name || 'Untitled List',
            items: [],
            createdAt: new Date().toISOString()
        };
        
        state.lists.push(list);
        state.currentListId = list.id;
        saveToStorage();
        
        return list;
    }

    function deleteList(listId) {
        state.lists = state.lists.filter(l => l.id !== listId);
        
        if (state.currentListId === listId) {
            state.currentListId = state.lists.length > 0 ? state.lists[0].id : null;
        }
        
        saveToStorage();
    }

    function getCurrentList() {
        if (state.isViewingShared) {
            return state.sharedListData;
        }
        return state.lists.find(l => l.id === state.currentListId);
    }

    function selectList(listId) {
        state.currentListId = listId;
        state.currentFilter = 'all';
        render();
    }

    // ===== Item Management =====
    function addItem(name, price, tag, customTagValue) {
        const list = getCurrentList();
        if (!list) return;
        
        const item = {
            id: generateId(),
            name: name,
            price: price !== '' ? parseFloat(price) : null,
            tag: tag === 'custom' ? 'custom' : tag,
            customTag: tag === 'custom' ? customTagValue : null,
            done: false,
            note: '',
            createdAt: new Date().toISOString()
        };
        
        list.items.push(item);
        
        if (state.isViewingShared) {
            updateSharedUrl();
        } else {
            saveToStorage();
        }
        
        return item;
    }

    function updateItem(itemId, updates) {
        const list = getCurrentList();
        if (!list) return;
        
        const item = list.items.find(i => i.id === itemId);
        if (item) {
            Object.assign(item, updates);
            
            if (state.isViewingShared) {
                updateSharedUrl();
            } else {
                saveToStorage();
            }
        }
    }

    function deleteItem(itemId) {
        const list = getCurrentList();
        if (!list) return;
        
        list.items = list.items.filter(i => i.id !== itemId);
        
        if (state.isViewingShared) {
            updateSharedUrl();
        } else {
            saveToStorage();
        }
    }

    function toggleItemDone(itemId) {
        const list = getCurrentList();
        if (!list) return;
        
        const item = list.items.find(i => i.id === itemId);
        if (item) {
            item.done = !item.done;
            
            if (state.isViewingShared) {
                updateSharedUrl();
            } else {
                saveToStorage();
            }
        }
    }

    // ===== Rendering =====
    function render() {
        if (state.isViewingShared) return;
        
        renderLists();
        renderCurrentList();
    }

    function renderLists() {
        elements.listsContainer.innerHTML = '';
        
        state.lists.forEach(list => {
            const li = document.createElement('li');
            li.className = `list-item ${list.id === state.currentListId ? 'active' : ''}`;
            li.innerHTML = `
                <span class="list-item-name">${escapeHtml(list.name)}</span>
                <span class="list-item-count">${list.items.length}</span>
            `;
            li.addEventListener('click', () => selectList(list.id));
            elements.listsContainer.appendChild(li);
        });
    }

    function renderCurrentList() {
        const list = getCurrentList();
        
        if (!list) {
            elements.emptyState.classList.remove('hidden');
            elements.listView.classList.add('hidden');
            return;
        }
        
        elements.emptyState.classList.add('hidden');
        elements.listView.classList.remove('hidden');
        
        elements.listTitle.value = list.name;
        
        const filteredItems = filterItems(list.items);
        renderItems(filteredItems);
        updateSummary(list.items);
        updateFilterTabs();
    }

    function filterItems(items) {
        if (state.currentFilter === 'all') return items;
        return items.filter(item => item.tag === state.currentFilter);
    }

    function renderItems(items) {
        elements.itemsContainer.innerHTML = '';
        
        items.forEach(item => {
            const div = document.createElement('div');
            div.className = `item-card ${item.done ? 'done' : ''}`;
            div.dataset.id = item.id;
            
            const tagInfo = tagConfig[item.tag] || { label: item.customTag || 'Custom', class: 'custom' };
            const priceDisplay = item.price !== null ? formatPrice(item.price) : '';
            
            const canEdit = !state.isViewingShared || state.allowSharedEdit;
            
            div.innerHTML = `
                <input type="checkbox" class="item-checkbox" ${item.done ? 'checked' : ''} ${!canEdit ? 'disabled' : ''}>
                <div class="item-info">
                    <div class="item-name">${escapeHtml(item.name)}</div>
                    ${item.note ? `<div class="item-note">📝 ${escapeHtml(item.note)}</div>` : ''}
                </div>
                ${priceDisplay ? `<div class="item-price">${priceDisplay}</div>` : ''}
                <span class="item-tag ${tagInfo.class}">${item.tag === 'custom' ? escapeHtml(item.customTag || 'Custom') : tagInfo.label}</span>
                <div class="item-actions">
                    ${canEdit ? `
                        <button class="item-btn note" title="Add Note">📝</button>
                        <button class="item-btn delete" title="Delete">🗑️</button>
                    ` : ''}
                </div>
            `;
            
            elements.itemsContainer.appendChild(div);
        });
        
        // Update item count
        elements.itemCount.textContent = `${items.length} item${items.length !== 1 ? 's' : ''}`;
    }

    function updateSummary(items) {
        const total = items.reduce((sum, item) => {
            if (item.price !== null && !item.done) {
                return sum + item.price;
            }
            return sum;
        }, 0);
        
        elements.totalItems.textContent = items.length;
        elements.totalValue.textContent = formatPrice(total);
    }

    function updateFilterTabs() {
        document.querySelectorAll('.filter-tab').forEach(tab => {
            tab.classList.toggle('active', tab.dataset.filter === state.currentFilter);
        });
    }

    function escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    // ===== Event Handlers =====
    function setupEventListeners() {
        // New List buttons
        elements.newListBtn.addEventListener('click', openNewListModal);
        elements.createFirstListBtn.addEventListener('click', openNewListModal);
        
        // New List Modal
        elements.closeNewListModal.addEventListener('click', closeNewListModal);
        elements.cancelNewList.addEventListener('click', closeNewListModal);
        elements.confirmNewList.addEventListener('click', handleCreateList);
        elements.newListName.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') handleCreateList();
        });
        
        // List title change
        elements.listTitle.addEventListener('change', handleListTitleChange);
        elements.listTitle.addEventListener('blur', handleListTitleChange);
        
        // Add Item
        elements.addItemBtn.addEventListener('click', handleAddItem);
        elements.itemName.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') handleAddItem();
        });
        
        // Custom tag toggle
        elements.itemTag.addEventListener('change', () => {
            elements.customTag.classList.toggle('hidden', elements.itemTag.value !== 'custom');
        });
        
        // Filter tabs
        document.querySelectorAll('.filter-tab').forEach(tab => {
            tab.addEventListener('click', () => {
                state.currentFilter = tab.dataset.filter;
                renderCurrentList();
            });
        });
        
        // Items container (delegation)
        elements.itemsContainer.addEventListener('click', handleItemAction);
        elements.itemsContainer.addEventListener('change', handleItemCheckbox);
        
        // Share button
        elements.shareBtn.addEventListener('click', openShareModal);
        elements.closeShareModal.addEventListener('click', closeShareModal);
        elements.copyLinkBtn.addEventListener('click', handleCopyLink);
        elements.allowEdit.addEventListener('change', updateShareLink);
        
        // Delete list
        elements.deleteListBtn.addEventListener('click', handleDeleteList);
        
        // Shared list buttons
        elements.saveSharedBtn.addEventListener('click', handleSaveShared);
        elements.exitSharedBtn.addEventListener('click', handleExitShared);
        
        // Modal overlays
        document.querySelectorAll('.modal-overlay').forEach(overlay => {
            overlay.addEventListener('click', () => {
                closeShareModal();
                closeNewListModal();
            });
        });
    }

    function openNewListModal() {
        elements.newListModal.classList.remove('hidden');
        elements.newListName.value = '';
        elements.newListName.focus();
    }

    function closeNewListModal() {
        elements.newListModal.classList.add('hidden');
    }

    function handleCreateList() {
        const name = elements.newListName.value.trim();
        if (!name) {
            showToast('Please enter a list name');
            return;
        }
        
        createList(name);
        closeNewListModal();
        render();
        showToast('List created!');
    }

    function handleListTitleChange() {
        const list = getCurrentList();
        if (!list) return;
        
        const newName = elements.listTitle.value.trim();
        if (newName && newName !== list.name) {
            list.name = newName;
            
            if (state.isViewingShared) {
                updateSharedUrl();
            } else {
                saveToStorage();
                renderLists();
            }
        }
    }

    function handleAddItem() {
        const name = elements.itemName.value.trim();
        const price = elements.itemPrice.value;
        const tag = elements.itemTag.value;
        const customTagValue = elements.customTag.value.trim();
        
        if (!name) {
            showToast('Please enter an item name');
            elements.itemName.focus();
            return;
        }
        
        if (tag === 'custom' && !customTagValue) {
            showToast('Please enter a custom tag');
            elements.customTag.focus();
            return;
        }
        
        addItem(name, price, tag, customTagValue);
        
        // Clear inputs
        elements.itemName.value = '';
        elements.itemPrice.value = '';
        elements.itemTag.value = 'sell';
        elements.customTag.value = '';
        elements.customTag.classList.add('hidden');
        elements.itemName.focus();
        
        renderCurrentList();
        showToast('Item added!');
    }

    function handleItemAction(e) {
        const btn = e.target.closest('.item-btn');
        if (!btn) return;
        
        const card = e.target.closest('.item-card');
        const itemId = card.dataset.id;
        
        if (btn.classList.contains('delete')) {
            deleteItem(itemId);
            renderCurrentList();
            showToast('Item deleted');
        } else if (btn.classList.contains('note')) {
            const list = getCurrentList();
            const item = list.items.find(i => i.id === itemId);
            const newNote = prompt('Add a note:', item.note || '');
            
            if (newNote !== null) {
                updateItem(itemId, { note: newNote });
                renderCurrentList();
                if (newNote) showToast('Note added!');
            }
        }
    }

    function handleItemCheckbox(e) {
        if (!e.target.classList.contains('item-checkbox')) return;
        
        const card = e.target.closest('.item-card');
        const itemId = card.dataset.id;
        
        toggleItemDone(itemId);
        renderCurrentList();
    }

    function openShareModal() {
        elements.shareModal.classList.remove('hidden');
        updateShareLink();
    }

    function closeShareModal() {
        elements.shareModal.classList.add('hidden');
    }

    function updateShareLink() {
        elements.shareLink.value = generateShareLink();
    }

    function handleCopyLink() {
        const link = elements.shareLink.value;
        
        navigator.clipboard.writeText(link).then(() => {
            showToast('Link copied to clipboard!');
        }).catch(() => {
            elements.shareLink.select();
            document.execCommand('copy');
            showToast('Link copied!');
        });
    }

    function handleDeleteList() {
        const list = getCurrentList();
        if (!list) return;
        
        if (confirm(`Are you sure you want to delete "${list.name}"?`)) {
            deleteList(list.id);
            render();
            showToast('List deleted');
        }
    }

    function handleSaveShared() {
        if (!state.sharedListData) return;
        
        // Create a copy of the shared list as a new local list
        const newList = {
            ...state.sharedListData,
            id: generateId(),
            name: state.sharedListData.name + ' (Saved)',
            createdAt: new Date().toISOString()
        };
        
        state.lists.push(newList);
        saveToStorage();
        
        // Exit shared mode and show the saved list
        handleExitShared();
        state.currentListId = newList.id;
        render();
        showToast('List saved to your collection!');
    }

    function handleExitShared() {
        state.isViewingShared = false;
        state.sharedListData = null;
        
        // Clear URL
        window.history.replaceState({}, '', window.location.pathname);
        
        // Restore layout
        elements.sharedBanner.classList.add('hidden');
        document.querySelector('.sidebar').style.display = '';
        document.querySelector('.main-content').style.gridTemplateColumns = '';
        document.querySelector('.add-item-form').style.display = '';
        elements.listTitle.disabled = false;
        
        render();
    }

    // ===== Initialization =====
    function init() {
        loadFromStorage();
        setupEventListeners();
        
        // Check for shared list in URL
        checkForSharedList();
        
        if (!state.isViewingShared) {
            // Select first list if available
            if (state.lists.length > 0) {
                state.currentListId = state.lists[0].id;
            }
            render();
        }
    }

    // Start the app
    init();

})();
