import {
  ArrowSquareOut,
  BookmarkSimple,
  Copy,
  DownloadSimple,
  Eye,
  EyeSlash,
  FilePdf,
  FileText,
  FolderOpen,
  NoteBlank,
  PencilSimple,
  Plus,
  PushPin,
  Trash,
  UploadSimple,
} from '@phosphor-icons/react';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { DataTable } from '../components/data-display/DataTable';
import { DatePicker } from '../components/ui/DatePicker';
import { Modal } from '../components/ui/Modal';
import { SearchInput } from '../components/ui/SearchInput';
import { ViewModeToggle } from '../components/ui/ViewModeToggle';
import { useVault } from '../context/VaultContext';
import {
  BOOKMARK_CATEGORY_META,
  DOCUMENT_CATEGORY_META,
  formatDueCountdown,
  formatFileSize,
  formatThaiDate,
  getDaysUntil,
  getDomainFromUrl,
  NOTE_CATEGORY_META,
} from '../lib/format';
import { useHotkeyN } from '../lib/useHotkeyN';
import { useVaultSearch } from '../lib/useVaultSearch';
import {
  bookmarkFormSchema,
  documentFormSchema,
  noteFormSchema,
  validateWithSchema,
} from '../schemas';
import type {
  BookmarkCategory,
  BookmarkItem,
  DocumentCategory,
  DocumentItem,
  NoteCategory,
  PrivateNote,
  ViewMode,
} from '../types/vault';

type LibrarySubTab = 'bookmarks' | 'documents' | 'notes';

interface LibraryViewProps {
  initialSubTab?: LibrarySubTab;
  autoOpenNew?: boolean;
  onConsumedAutoOpen?: () => void;
}

export const LibraryView: React.FC<LibraryViewProps> = ({
  initialSubTab = 'bookmarks',
  autoOpenNew,
  onConsumedAutoOpen,
}) => {
  const {
    data,
    authUser,
    saveBookmark,
    deleteBookmark,
    togglePinBookmark,
    saveDocument,
    deleteDocument,
    uploadDocumentFile,
    resolveDocumentUrl,
    saveNote,
    deleteNote,
    togglePinNote,
    copyToClipboard,
    showToast,
  } = useVault();

  const [subTab, setSubTab] = useState<LibrarySubTab>(initialSubTab);
  const [viewMode, setViewMode] = useState<ViewMode>('table');
  const [search, setSearch] = useState('');

  // Quick Inline Bookmark State (Desktop fast add!)
  const [quickUrl, setQuickUrl] = useState('');
  const [quickTitle, setQuickTitle] = useState('');
  const [quickBmCat, setQuickBmCat] = useState<BookmarkCategory>('personal_portal');

  // Bookmark Modal
  const [bmModalOpen, setBmModalOpen] = useState<boolean>(
    () => Boolean(autoOpenNew) && initialSubTab === 'bookmarks'
  );
  const [editingBm, setEditingBm] = useState<BookmarkItem | null>(null);
  const [bmTitle, setBmTitle] = useState('');
  const [bmUrl, setBmUrl] = useState('');
  const [bmCategory, setBmCategory] = useState<BookmarkCategory>('personal_portal');
  const [bmTagsInput, setBmTagsInput] = useState('');
  const [bmNotes, setBmNotes] = useState('');
  const [bmPinned, setBmPinned] = useState(false);

  // Document Modal
  const [docModalOpen, setDocModalOpen] = useState<boolean>(
    () => Boolean(autoOpenNew) && initialSubTab === 'documents'
  );
  const [editingDoc, setEditingDoc] = useState<DocumentItem | null>(null);
  const [docTitle, setDocTitle] = useState('');
  const [docCategory, setDocCategory] = useState<DocumentCategory>('insurance');
  const [docExternalUrl, setDocExternalUrl] = useState('');
  const [docExpiryDate, setDocExpiryDate] = useState('');
  const [docLinkedAssetId, setDocLinkedAssetId] = useState('');
  const [docNotes, setDocNotes] = useState('');
  const [docFileName, setDocFileName] = useState<string | undefined>(undefined);
  const [docMimeType, setDocMimeType] = useState<string | undefined>(undefined);
  const [docFileSize, setDocFileSize] = useState<number | undefined>(undefined);
  const [docDataUrl, setDocDataUrl] = useState<string | undefined>(undefined);
  const [docStoragePath, setDocStoragePath] = useState<string | undefined>(undefined);
  const [docUploading, setDocUploading] = useState(false);
  const docFileInputRef = useRef<HTMLInputElement | null>(null);

  // Preview Modal for local or Supabase Storage image/PDF document
  const [previewDoc, setPreviewDoc] = useState<DocumentItem | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  // Note Modal
  const [noteModalOpen, setNoteModalOpen] = useState<boolean>(
    () => Boolean(autoOpenNew) && initialSubTab === 'notes'
  );
  const [editingNote, setEditingNote] = useState<PrivateNote | null>(null);
  const [noteTitle, setNoteTitle] = useState('');
  const [noteCategory, setNoteCategory] = useState<NoteCategory>('bank_account');
  const [noteQuickCopy, setNoteQuickCopy] = useState('');
  const [noteContent, setNoteContent] = useState('');
  const [noteSensitive, setNoteSensitive] = useState(false);
  const [notePinned, setNotePinned] = useState(true);
  const [revealedNoteIds, setRevealedNoteIds] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (autoOpenNew) onConsumedAutoOpen?.();
  }, [autoOpenNew, onConsumedAutoOpen]);

  const openNewBookmark = useCallback(() => {
    setEditingBm(null);
    setBmTitle('');
    setBmUrl('');
    setBmCategory('personal_portal');
    setBmTagsInput('');
    setBmNotes('');
    setBmPinned(false);
    setBmModalOpen(true);
  }, []);

  const openNewDocument = useCallback(() => {
    setEditingDoc(null);
    setDocTitle('');
    setDocCategory('insurance');
    setDocExternalUrl('');
    setDocExpiryDate('');
    setDocLinkedAssetId('');
    setDocNotes('');
    setDocFileName(undefined);
    setDocMimeType(undefined);
    setDocFileSize(undefined);
    setDocDataUrl(undefined);
    setDocStoragePath(undefined);
    setDocModalOpen(true);
  }, []);

  const openNewNote = useCallback(() => {
    setEditingNote(null);
    setNoteTitle('');
    setNoteCategory('bank_account');
    setNoteQuickCopy('');
    setNoteContent('');
    setNoteSensitive(false);
    setNotePinned(true);
    setNoteModalOpen(true);
  }, []);

  const handleOpenNewForActiveTab = useCallback(() => {
    if (subTab === 'bookmarks') openNewBookmark();
    else if (subTab === 'documents') openNewDocument();
    else openNewNote();
  }, [subTab, openNewBookmark, openNewDocument, openNewNote]);

  useHotkeyN(
    !bmModalOpen && !docModalOpen && !noteModalOpen && !previewDoc,
    handleOpenNewForActiveTab
  );

  // Quick Inline Bookmark Add
  const handleQuickAddBookmark = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedUrl = quickUrl.trim();
    if (!cleanedUrl) return;
    const normalizedUrl = cleanedUrl.startsWith('http') ? cleanedUrl : `https://${cleanedUrl}`;
    const derivedTitle = quickTitle.trim() || getDomainFromUrl(normalizedUrl);
    saveBookmark({
      title: derivedTitle,
      url: normalizedUrl,
      category: quickBmCat,
      pinned: false,
    });
    setQuickUrl('');
    setQuickTitle('');
  };

  const handleSaveBookmark = (e: React.FormEvent) => {
    e.preventDefault();
    const tags = bmTagsInput
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);
    const validation = validateWithSchema(bookmarkFormSchema, {
      title: bmTitle,
      url: bmUrl,
      category: bmCategory,
      tags: tags.length > 0 ? tags : undefined,
      notes: bmNotes || undefined,
      pinned: bmPinned,
    });
    if (!validation.ok) {
      showToast(validation.firstError);
      return;
    }
    const normalizedUrl = validation.data.url.startsWith('http')
      ? validation.data.url
      : `https://${validation.data.url}`;
    saveBookmark({
      id: editingBm?.id,
      ...validation.data,
      url: normalizedUrl,
    });
    setBmModalOpen(false);
  };

  const handleDocFilePicked = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setDocUploading(true);
    const uploaded = await uploadDocumentFile(file);
    setDocUploading(false);
    e.target.value = '';
    if (!uploaded) return;

    setDocFileName(uploaded.fileName);
    setDocMimeType(uploaded.mimeType);
    setDocFileSize(uploaded.fileSize);
    setDocDataUrl(uploaded.dataUrl);
    setDocStoragePath(uploaded.storagePath);
    if (!docTitle.trim()) {
      setDocTitle(uploaded.fileName.replace(/\.[^.]+$/, ''));
    }
  };

  const handleOpenPreview = async (doc: DocumentItem) => {
    const url = await resolveDocumentUrl(doc);
    if (!url) {
      showToast('ไม่สามารถเปิดไฟล์นี้ได้ในขณะนี้');
      return;
    }
    setPreviewDoc(doc);
    setPreviewUrl(url);
  };

  const handleSaveDocument = (e: React.FormEvent) => {
    e.preventDefault();
    const validation = validateWithSchema(documentFormSchema, {
      title: docTitle,
      category: docCategory,
      externalUrl: docExternalUrl || undefined,
      expiryDate: docExpiryDate || undefined,
      linkedAssetId: docLinkedAssetId || undefined,
      notes: docNotes || undefined,
    });
    if (!validation.ok) {
      showToast(validation.firstError);
      return;
    }
    saveDocument({
      id: editingDoc?.id,
      ...validation.data,
      fileName: docFileName,
      mimeType: docMimeType,
      fileSize: docFileSize,
      dataUrl: docDataUrl,
      storagePath: docStoragePath,
    });
    setDocModalOpen(false);
  };

  const handleSaveNote = (e: React.FormEvent) => {
    e.preventDefault();
    const validation = validateWithSchema(noteFormSchema, {
      title: noteTitle,
      category: noteCategory,
      quickCopyValue: noteQuickCopy || undefined,
      content: noteContent,
      isSensitive: noteSensitive,
      pinned: notePinned,
    });
    if (!validation.ok) {
      showToast(validation.firstError);
      return;
    }
    saveNote({
      id: editingNote?.id,
      ...validation.data,
    });
    setNoteModalOpen(false);
  };

  // Backend SWR debounced search for active sub-tab
  const { items: searchedBookmarks, isLoading: loadingBookmarks } = useVaultSearch<BookmarkItem>({
    scope: 'bookmarks',
    query: subTab === 'bookmarks' ? search : '',
    debounceMs: 300,
  });

  const { items: searchedDocuments, isLoading: loadingDocuments } = useVaultSearch<DocumentItem>({
    scope: 'documents',
    query: subTab === 'documents' ? search : '',
    debounceMs: 300,
  });

  const { items: searchedNotes, isLoading: loadingNotes } = useVaultSearch<PrivateNote>({
    scope: 'notes',
    query: subTab === 'notes' ? search : '',
    debounceMs: 300,
  });

  const isSearchLoading =
    subTab === 'bookmarks'
      ? loadingBookmarks
      : subTab === 'documents'
      ? loadingDocuments
      : loadingNotes;

  const filteredBookmarks = useMemo(() => {
    return [...searchedBookmarks].sort(
      (a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned))
    );
  }, [searchedBookmarks]);

  const filteredDocuments = searchedDocuments;

  const filteredNotes = useMemo(() => {
    return [...searchedNotes].sort(
      (a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned))
    );
  }, [searchedNotes]);

  const assetNameMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const a of data.assets) map.set(a.id, a.name);
    return map;
  }, [data.assets]);

  return (
    <div className="space-y-5 animate-kura-enter">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-[0.12em] text-[var(--text-muted)] font-medium">
            Personal Library & Pocket Vault
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight">
            คลังลิงก์ เอกสาร & บันทึกด่วน
          </h1>
        </div>

        <div className="flex items-center gap-2">
          <ViewModeToggle mode={viewMode} onChange={setViewMode} />
          <button
            type="button"
            onClick={handleOpenNewForActiveTab}
            className="kura-btn-primary px-4 py-2 text-xs sm:text-sm inline-flex items-center gap-1.5"
          >
            <Plus size={15} weight="bold" />
            {subTab === 'bookmarks'
              ? 'เพิ่มบุ๊กมาร์ก'
              : subTab === 'documents'
              ? 'เพิ่มไฟล์เอกสาร'
              : 'เพิ่มบันทึกด่วน'}
            <kbd className="hidden lg:inline-block ml-1 rounded bg-white/15 px-1.5 py-0.5 text-[10px] font-mono-num">
              N
            </kbd>
          </button>
        </div>
      </div>

      {/* Sub-Tab Switcher + Search */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-1 self-start">
          <button
            type="button"
            onClick={() => setSubTab('bookmarks')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
              subTab === 'bookmarks'
                ? 'bg-[var(--text-primary)] text-[var(--text-inverse)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <BookmarkSimple size={14} weight="bold" />
            บุ๊กมาร์กลิงก์ ({data.bookmarks.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('documents')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
              subTab === 'documents'
                ? 'bg-[var(--text-primary)] text-[var(--text-inverse)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <FolderOpen size={14} weight="bold" />
            ไฟล์เอกสาร ({data.documents.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('notes')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
              subTab === 'notes'
                ? 'bg-[var(--text-primary)] text-[var(--text-inverse)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <NoteBlank size={14} weight="bold" />
            บันทึกด่วน ({data.notes.length})
          </button>
        </div>

        <SearchInput
          value={search}
          onChange={setSearch}
          isLoading={isSearchLoading}
          placeholder="กรองข้อมูลในแท็บนี้..."
          className="md:w-72"
        />
      </div>

      {/* ============================================================
          SUB-TAB 1: BOOKMARKS
         ============================================================ */}
      {subTab === 'bookmarks' && (
        <div className="space-y-4">
          {/* Inline Fast Bookmark Bar (Desktop & Web quick add) */}
          <form
            onSubmit={handleQuickAddBookmark}
            className="kura-card p-3 flex flex-col md:flex-row items-stretch md:items-center gap-2 bg-[var(--bg-subtle)]"
          >
            <input
              type="text"
              value={quickUrl}
              onChange={(e) => setQuickUrl(e.target.value)}
              placeholder="วางลิงก์ URL เช่น efiling.rd.go.th แล้วกด Enter เพิ่มด่วน..."
              className="kura-input font-mono-num text-xs md:flex-[1.4] bg-[var(--bg-surface)]"
            />
            <input
              type="text"
              value={quickTitle}
              onChange={(e) => setQuickTitle(e.target.value)}
              placeholder="ชื่อลิงก์ (ไม่ใส่ก็ได้)"
              className="kura-input text-xs md:flex-1 bg-[var(--bg-surface)]"
            />
            <select
              value={quickBmCat}
              onChange={(e) => setQuickBmCat(e.target.value as BookmarkCategory)}
              className="kura-input text-xs md:w-44 bg-[var(--bg-surface)]"
            >
              {(Object.keys(BOOKMARK_CATEGORY_META) as BookmarkCategory[]).map((cat) => (
                <option key={cat} value={cat}>
                  {BOOKMARK_CATEGORY_META[cat].label}
                </option>
              ))}
            </select>
            <button
              type="submit"
              disabled={!quickUrl.trim()}
              className="kura-btn-primary px-4 py-2 text-xs shrink-0 disabled:opacity-40"
            >
              บันทึกด่วน
            </button>
          </form>

          {filteredBookmarks.length === 0 ? (
            <div className="kura-card p-10 text-center space-y-2">
              <BookmarkSimple size={26} className="mx-auto text-[var(--text-muted)]" />
              <div className="text-sm font-medium">ยังไม่มีลิงก์บุ๊กมาร์ก</div>
              <p className="text-xs text-[var(--text-muted)]">
                วาง URL ด้านบนเพื่อเก็บเว็บยื่นภาษี พอร์ตลงทุน หรือเครื่องมือที่ใช้ประจำ
              </p>
            </div>
          ) : (
            <>
              {viewMode === 'table' && (
                <div className="hidden md:block kura-card overflow-hidden">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                        <th className="py-2.5 px-4 font-semibold">ชื่อเว็บ / ลิงก์</th>
                        <th className="py-2.5 px-3 font-semibold">หมวดหมู่</th>
                        <th className="py-2.5 px-3 font-semibold">แท็ก & หมายเหตุ</th>
                        <th className="py-2.5 px-4 font-semibold text-right">จัดการ</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-hairline)] text-sm">
                      {filteredBookmarks.map((bm) => {
                        const meta = BOOKMARK_CATEGORY_META[bm.category];
                        return (
                          <tr
                            key={bm.id}
                            className="hover:bg-[var(--bg-subtle)] transition-colors"
                          >
                            <td className="py-3 px-4">
                              <a
                                href={bm.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="font-medium text-[var(--text-primary)] hover:underline underline-offset-2 inline-flex items-center gap-1.5"
                              >
                                {bm.title}
                                <ArrowSquareOut
                                  size={13}
                                  weight="bold"
                                  className="text-[var(--text-muted)]"
                                />
                              </a>
                              <div className="text-xs font-mono-num text-[var(--text-muted)] truncate max-w-md">
                                {getDomainFromUrl(bm.url)}
                              </div>
                            </td>
                            <td className="py-3 px-3">
                              <span className={`kura-badge kura-badge-${meta.badgeTone}`}>
                                {meta.label}
                              </span>
                            </td>
                            <td className="py-3 px-3 text-xs text-[var(--text-secondary)]">
                              <div className="flex flex-wrap gap-1 mb-0.5">
                                {(bm.tags || []).map((t) => (
                                  <span key={t} className="kura-badge kura-badge-neutral">
                                    #{t}
                                  </span>
                                ))}
                              </div>
                              {bm.notes && (
                                <span className="text-[var(--text-muted)] line-clamp-1">
                                  {bm.notes}
                                </span>
                              )}
                            </td>
                            <td className="py-3 px-4 text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => togglePinBookmark(bm.id)}
                                  title="ปักหมุดหน้าภาพรวม"
                                  className={`kura-btn-ghost p-1.5 ${
                                    bm.pinned ? 'text-[var(--text-primary)]' : ''
                                  }`}
                                >
                                  <PushPin size={14} weight={bm.pinned ? 'fill' : 'regular'} />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void copyToClipboard(bm.url, `ลิงก์ ${bm.title}`)}
                                  title="คัดลอก URL"
                                  className="kura-btn-ghost p-1.5"
                                >
                                  <Copy size={14} weight="bold" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingBm(bm);
                                    setBmTitle(bm.title);
                                    setBmUrl(bm.url);
                                    setBmCategory(bm.category);
                                    setBmTagsInput((bm.tags || []).join(', '));
                                    setBmNotes(bm.notes || '');
                                    setBmPinned(Boolean(bm.pinned));
                                    setBmModalOpen(true);
                                  }}
                                  className="kura-btn-ghost p-1.5"
                                >
                                  <PencilSimple size={14} weight="bold" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => deleteBookmark(bm.id)}
                                  className="kura-btn-ghost p-1.5 hover:text-[var(--pastel-rose-text)]"
                                >
                                  <Trash size={14} weight="bold" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}

              <div
                className={`${
                  viewMode === 'table' ? 'grid md:hidden' : 'grid'
                } grid-cols-1 md:grid-cols-2 gap-3.5`}
              >
                {filteredBookmarks.map((bm) => {
                  const meta = BOOKMARK_CATEGORY_META[bm.category];
                  return (
                    <article
                      key={bm.id}
                      className="kura-card kura-card-interactive p-4 flex flex-col justify-between gap-3"
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-start justify-between gap-2">
                          <span className={`kura-badge kura-badge-${meta.badgeTone}`}>
                            {meta.label}
                          </span>
                          <button
                            type="button"
                            onClick={() => togglePinBookmark(bm.id)}
                            className={`p-1 ${
                              bm.pinned ? 'text-[var(--text-primary)]' : 'text-[var(--text-muted)]'
                            }`}
                          >
                            <PushPin size={14} weight={bm.pinned ? 'fill' : 'regular'} />
                          </button>
                        </div>
                        <a
                          href={bm.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="block text-sm font-semibold hover:underline"
                        >
                          {bm.title}
                        </a>
                        <div className="text-xs font-mono-num text-[var(--text-muted)] truncate">
                          {getDomainFromUrl(bm.url)}
                        </div>
                        {bm.notes && (
                          <p className="text-xs text-[var(--text-secondary)]">{bm.notes}</p>
                        )}
                      </div>

                      <div className="pt-2 border-t border-[var(--border-hairline)] flex items-center justify-between">
                        <a
                          href={bm.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="kura-btn-secondary px-2.5 py-1 text-xs inline-flex items-center gap-1"
                        >
                          เปิดเว็บ
                          <ArrowSquareOut size={12} weight="bold" />
                        </a>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => void copyToClipboard(bm.url, `ลิงก์ ${bm.title}`)}
                            className="kura-btn-ghost p-1.5"
                          >
                            <Copy size={14} weight="bold" />
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteBookmark(bm.id)}
                            className="kura-btn-ghost p-1.5 hover:text-[var(--pastel-rose-text)]"
                          >
                            <Trash size={14} weight="bold" />
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            </>
          )}
        </div>
      )}

      {/* ============================================================
          SUB-TAB 2: DOCUMENTS
         ============================================================ */}
      {subTab === 'documents' && (
        <div className="space-y-4">
          {filteredDocuments.length === 0 ? (
            <div className="kura-card p-10 text-center space-y-3">
              <FolderOpen size={28} className="mx-auto text-[var(--text-muted)]" />
              <div className="text-sm font-medium">ยังไม่มีไฟล์เอกสารสำคัญ</div>
              <p className="text-xs text-[var(--text-muted)] max-w-sm mx-auto">
                เก็บกรมธรรม์ประกัน ใบรับประกันอุปกรณ์ สำเนาเอกสาร หรือวางลิงก์ Cloud Drive พร้อมตั้งวันหมดอายุได้
              </p>
              <button
                type="button"
                onClick={openNewDocument}
                className="kura-btn-primary px-4 py-2 text-xs inline-flex items-center gap-1.5"
              >
                <Plus size={14} weight="bold" />
                เพิ่มเอกสารแรก
              </button>
            </div>
          ) : (
            <>
              {viewMode === 'table' && (
                <div className="hidden md:block kura-card overflow-hidden">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                        <th className="py-2.5 px-4 font-semibold">ชื่อเอกสาร & ไฟล์</th>
                        <th className="py-2.5 px-3 font-semibold">หมวดหมู่</th>
                        <th className="py-2.5 px-3 font-semibold">ทรัพย์สินที่ผูก / วันหมดอายุ</th>
                        <th className="py-2.5 px-4 font-semibold text-right">เปิดดู / จัดการ</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-hairline)] text-sm">
                      {filteredDocuments.map((doc) => {
                        const meta = DOCUMENT_CATEGORY_META[doc.category];
                        const linkedAsset = doc.linkedAssetId
                          ? assetNameMap.get(doc.linkedAssetId)
                          : undefined;
                        const expiryInfo = doc.expiryDate
                          ? formatDueCountdown(getDaysUntil(doc.expiryDate))
                          : null;

                        return (
                          <tr
                            key={doc.id}
                            className="hover:bg-[var(--bg-subtle)] transition-colors"
                          >
                            <td className="py-3 px-4">
                              <div className="flex items-start gap-2.5">
                                {doc.mimeType?.includes('pdf') ? (
                                  <FilePdf
                                    size={18}
                                    weight="bold"
                                    className="text-[var(--pastel-rose-text)] mt-0.5 shrink-0"
                                  />
                                ) : (
                                  <FileText
                                    size={18}
                                    weight="bold"
                                    className="text-[var(--text-secondary)] mt-0.5 shrink-0"
                                  />
                                )}
                                <div className="min-w-0">
                                  <div className="font-medium">{doc.title}</div>
                                  <div className="text-xs font-mono-num text-[var(--text-muted)]">
                                    {doc.fileName || (doc.externalUrl ? getDomainFromUrl(doc.externalUrl) : 'ยังไม่ได้แนบไฟล์')}
                                    {doc.fileSize ? ` · ${formatFileSize(doc.fileSize)}` : ''}
                                  </div>
                                </div>
                              </div>
                            </td>
                            <td className="py-3 px-3">
                              <span className={`kura-badge kura-badge-${meta.badgeTone}`}>
                                {meta.label}
                              </span>
                            </td>
                            <td className="py-3 px-3 text-xs">
                              {linkedAsset && (
                                <div className="text-[var(--text-secondary)] truncate max-w-xs">
                                  ผูกกับ: {linkedAsset}
                                </div>
                              )}
                              {doc.expiryDate && expiryInfo ? (
                                <div className="mt-1 flex items-center gap-1.5">
                                  <span className="font-mono-num text-[var(--text-muted)]">
                                    หมดอายุ {formatThaiDate(doc.expiryDate)}
                                  </span>
                                  <span className={`kura-badge kura-badge-${expiryInfo.tone}`}>
                                    {expiryInfo.label}
                                  </span>
                                </div>
                              ) : (
                                !linkedAsset && <span className="text-[var(--text-muted)]">—</span>
                              )}
                            </td>
                            <td className="py-3 px-4 text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-1">
                                {(doc.dataUrl || doc.storagePath) && (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => void handleOpenPreview(doc)}
                                      className="kura-btn-secondary px-2.5 py-1 text-xs inline-flex items-center gap-1"
                                    >
                                      <Eye size={13} weight="bold" />
                                      เปิดดู
                                    </button>
                                    {doc.dataUrl && (
                                      <a
                                        href={doc.dataUrl}
                                        download={doc.fileName || `${doc.title}.bin`}
                                        className="kura-btn-ghost p-1.5"
                                        title="ดาวน์โหลดไฟล์"
                                      >
                                        <DownloadSimple size={14} weight="bold" />
                                      </a>
                                    )}
                                  </>
                                )}
                                {doc.externalUrl && (
                                  <a
                                    href={doc.externalUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="kura-btn-secondary px-2.5 py-1 text-xs inline-flex items-center gap-1"
                                  >
                                    เปิดลิงก์
                                    <ArrowSquareOut size={12} weight="bold" />
                                  </a>
                                )}
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingDoc(doc);
                                    setDocTitle(doc.title);
                                    setDocCategory(doc.category);
                                    setDocExternalUrl(doc.externalUrl || '');
                                    setDocExpiryDate(doc.expiryDate || '');
                                    setDocLinkedAssetId(doc.linkedAssetId || '');
                                    setDocNotes(doc.notes || '');
                                    setDocFileName(doc.fileName);
                                    setDocMimeType(doc.mimeType);
                                    setDocFileSize(doc.fileSize);
                                    setDocDataUrl(doc.dataUrl);
                                    setDocStoragePath(doc.storagePath);
                                    setDocModalOpen(true);
                                  }}
                                  className="kura-btn-ghost p-1.5"
                                >
                                  <PencilSimple size={14} weight="bold" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => deleteDocument(doc.id)}
                                  className="kura-btn-ghost p-1.5 hover:text-[var(--pastel-rose-text)]"
                                >
                                  <Trash size={14} weight="bold" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}

              <div
                className={`${
                  viewMode === 'table' ? 'grid md:hidden' : 'grid'
                } grid-cols-1 md:grid-cols-2 gap-3.5`}
              >
                {filteredDocuments.map((doc) => {
                  const meta = DOCUMENT_CATEGORY_META[doc.category];
                  return (
                    <article
                      key={doc.id}
                      className="kura-card kura-card-interactive p-4 flex flex-col justify-between gap-3"
                    >
                      <div className="space-y-1.5">
                        <span className={`kura-badge kura-badge-${meta.badgeTone}`}>
                          {meta.label}
                        </span>
                        <h2 className="text-sm font-semibold">{doc.title}</h2>
                        <div className="text-xs font-mono-num text-[var(--text-muted)]">
                          {doc.fileName || 'ยังไม่ได้แนบไฟล์'}
                          {doc.fileSize ? ` · ${formatFileSize(doc.fileSize)}` : ''}
                        </div>
                        {doc.notes && (
                          <p className="text-xs text-[var(--text-secondary)]">{doc.notes}</p>
                        )}
                      </div>
                      <div className="pt-2 border-t border-[var(--border-hairline)] flex items-center justify-between">
                        <div className="flex items-center gap-1.5">
                          {(doc.dataUrl || doc.storagePath) && (
                            <button
                              type="button"
                              onClick={() => void handleOpenPreview(doc)}
                              className="kura-btn-secondary px-2.5 py-1 text-xs"
                            >
                              เปิดดูไฟล์
                            </button>
                          )}
                          {doc.externalUrl && (
                            <a
                              href={doc.externalUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="kura-btn-secondary px-2.5 py-1 text-xs"
                            >
                              เปิดลิงก์
                            </a>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => deleteDocument(doc.id)}
                          className="kura-btn-ghost p-1.5 hover:text-[var(--pastel-rose-text)]"
                        >
                          <Trash size={14} weight="bold" />
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            </>
          )}
        </div>
      )}

      {/* ============================================================
          SUB-TAB 3: PRIVATE QUICK NOTES
         ============================================================ */}
      {subTab === 'notes' && (
        <div className="space-y-4">
          {filteredNotes.length === 0 ? (
            <div className="kura-card p-10 text-center space-y-2">
              <NoteBlank size={26} className="mx-auto text-[var(--text-muted)]" />
              <div className="text-sm font-medium">ยังไม่มีบันทึกสำคัญ</div>
            </div>
          ) : (
            <>
              {viewMode === 'table' && (
                <DataTable
                  headers={[
                    { label: 'หัวข้อบันทึก' },
                    { label: 'หมวดหมู่' },
                    { label: 'ค่าคัดลอกด่วน / เนื้อหา' },
                    { label: 'อัปเดต' },
                    { label: 'จัดการ', align: 'right' },
                  ]}
                >
                  {filteredNotes.map((item) => {
                    const meta = NOTE_CATEGORY_META[item.category];
                    const revealed = !item.isSensitive || Boolean(revealedNoteIds[item.id]);
                    return (
                      <tr
                        key={item.id}
                        className="hover:bg-[var(--bg-subtle)] transition-colors"
                      >
                        <td className="py-3 px-4 font-medium text-[var(--text-primary)]">
                          {item.title}
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap">
                          <span className={`kura-badge kura-badge-${meta.badgeTone}`}>
                            {meta.label}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-xs">
                          {item.quickCopyValue ? (
                            <div className="inline-flex items-center gap-1.5">
                              <span className="font-mono-num font-medium select-all">
                                {revealed ? item.quickCopyValue : '••••••••••••'}
                              </span>
                              {item.isSensitive && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setRevealedNoteIds((prev) => ({
                                      ...prev,
                                      [item.id]: !prev[item.id],
                                    }))
                                  }
                                  className="kura-btn-ghost p-1"
                                >
                                  {revealed ? <EyeSlash size={13} /> : <Eye size={13} />}
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() =>
                                  void copyToClipboard(
                                    item.quickCopyValue!,
                                    item.title,
                                    item.isSensitive
                                  )
                                }
                                className="kura-btn-secondary px-2 py-0.5 text-[11px] inline-flex items-center gap-1"
                              >
                                <Copy size={11} weight="bold" />
                                คัดลอก
                              </button>
                            </div>
                          ) : (
                            <span className="text-[var(--text-secondary)] line-clamp-1 max-w-xs">
                              {revealed ? item.content : 'ข้อมูลถูกซ่อนไว้'}
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-3 text-xs font-mono-num text-[var(--text-muted)] whitespace-nowrap">
                          {formatThaiDate(item.updatedAt)}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => togglePinNote(item.id)}
                              className={`kura-btn-ghost p-1.5 ${
                                item.pinned ? 'text-[var(--text-primary)]' : ''
                              }`}
                            >
                              <PushPin size={14} weight={item.pinned ? 'fill' : 'regular'} />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingNote(item);
                                setNoteTitle(item.title);
                                setNoteCategory(item.category);
                                setNoteQuickCopy(item.quickCopyValue || '');
                                setNoteContent(item.content);
                                setNoteSensitive(item.isSensitive);
                                setNotePinned(Boolean(item.pinned));
                                setNoteModalOpen(true);
                              }}
                              className="kura-btn-ghost p-1.5"
                            >
                              <PencilSimple size={14} weight="bold" />
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteNote(item.id)}
                              className="kura-btn-ghost p-1.5 hover:text-[var(--pastel-rose-text)]"
                            >
                              <Trash size={14} weight="bold" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </DataTable>
              )}

              <div
                className={`${
                  viewMode === 'table' ? 'grid md:hidden' : 'grid'
                } grid-cols-1 md:grid-cols-2 gap-3.5`}
              >
              {filteredNotes.map((item) => {
                const meta = NOTE_CATEGORY_META[item.category];
                const revealed = !item.isSensitive || Boolean(revealedNoteIds[item.id]);

                return (
                  <article
                    key={item.id}
                    className="kura-card kura-card-interactive p-5 flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="space-y-1 min-w-0">
                          <span className={`kura-badge kura-badge-${meta.badgeTone}`}>
                            {meta.label}
                          </span>
                          <h2 className="text-base font-semibold tracking-tight">{item.title}</h2>
                        </div>
                        <button
                          type="button"
                          onClick={() => togglePinNote(item.id)}
                          className={`p-1.5 rounded-md ${
                            item.pinned
                              ? 'text-[var(--text-primary)] bg-[var(--bg-active)]'
                              : 'text-[var(--text-muted)]'
                          }`}
                        >
                          <PushPin size={14} weight={item.pinned ? 'fill' : 'regular'} />
                        </button>
                      </div>

                      {item.quickCopyValue && (
                        <div className="rounded-md border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2 flex items-center justify-between gap-2">
                          <span className="font-mono-num text-sm font-medium truncate select-all">
                            {revealed ? item.quickCopyValue : '••••••••••••'}
                          </span>
                          <div className="flex items-center gap-1 shrink-0">
                            {item.isSensitive && (
                              <button
                                type="button"
                                onClick={() =>
                                  setRevealedNoteIds((prev) => ({
                                    ...prev,
                                    [item.id]: !prev[item.id],
                                  }))
                                }
                                className="kura-btn-ghost p-1.5"
                              >
                                {revealed ? <EyeSlash size={15} /> : <Eye size={15} />}
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() =>
                                void copyToClipboard(
                                  item.quickCopyValue!,
                                  item.title,
                                  item.isSensitive
                                )
                              }
                              className="kura-btn-secondary px-2.5 py-1 text-xs inline-flex items-center gap-1"
                            >
                              <Copy size={13} weight="bold" />
                              คัดลอก
                            </button>
                          </div>
                        </div>
                      )}

                      {item.content && (
                        <p className="text-xs text-[var(--text-secondary)] whitespace-pre-line leading-relaxed">
                          {revealed ? item.content : 'เนื้อหาถูกซ่อนไว้ กดไอคอนดวงตาเพื่ออ่าน'}
                        </p>
                      )}
                    </div>

                    <div className="pt-2.5 border-t border-[var(--border-hairline)] flex items-center justify-between text-xs text-[var(--text-muted)]">
                      <span>อัปเดต {formatThaiDate(item.updatedAt)}</span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingNote(item);
                            setNoteTitle(item.title);
                            setNoteCategory(item.category);
                            setNoteQuickCopy(item.quickCopyValue || '');
                            setNoteContent(item.content);
                            setNoteSensitive(item.isSensitive);
                            setNotePinned(Boolean(item.pinned));
                            setNoteModalOpen(true);
                          }}
                          className="kura-btn-ghost p-1.5"
                        >
                          <PencilSimple size={15} weight="bold" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteNote(item.id)}
                          className="kura-btn-ghost p-1.5 hover:text-[var(--pastel-rose-text)]"
                        >
                          <Trash size={15} weight="bold" />
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
              </div>
            </>
          )}
        </div>
      )}

      {/* Bookmark Modal */}
      <Modal
        open={bmModalOpen}
        onClose={() => setBmModalOpen(false)}
        title={editingBm ? 'แก้ไขบุ๊กมาร์ก' : 'เพิ่มบุ๊กมาร์กใหม่'}
      >
        <form onSubmit={handleSaveBookmark} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                ชื่อลิงก์ *
              </label>
              <input
                type="text"
                required
                value={bmTitle}
                onChange={(e) => setBmTitle(e.target.value)}
                placeholder="เช่น เว็บยื่นภาษีกรมสรรพากร"
                className="kura-input"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                หมวดหมู่
              </label>
              <select
                value={bmCategory}
                onChange={(e) => setBmCategory(e.target.value as BookmarkCategory)}
                className="kura-input"
              >
                {(Object.keys(BOOKMARK_CATEGORY_META) as BookmarkCategory[]).map((cat) => (
                  <option key={cat} value={cat}>
                    {BOOKMARK_CATEGORY_META[cat].label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
              URL เว็บไซต์ *
            </label>
            <input
              type="text"
              required
              value={bmUrl}
              onChange={(e) => setBmUrl(e.target.value)}
              placeholder="https://..."
              className="kura-input font-mono-num"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
              แท็ก (คั่นด้วยลูกน้ำ ,)
            </label>
            <input
              type="text"
              value={bmTagsInput}
              onChange={(e) => setBmTagsInput(e.target.value)}
              placeholder="เช่น ภาษี, การเงิน, สำคัญ"
              className="kura-input"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
              หมายเหตุ
            </label>
            <input
              type="text"
              value={bmNotes}
              onChange={(e) => setBmNotes(e.target.value)}
              className="kura-input"
            />
          </div>

          <label className="inline-flex items-center gap-2 text-xs text-[var(--text-secondary)] cursor-pointer">
            <input
              type="checkbox"
              checked={bmPinned}
              onChange={(e) => setBmPinned(e.target.checked)}
            />
            ปักหมุดไว้ที่หน้าภาพรวม
          </label>

          <div className="pt-2 flex justify-end gap-2 border-t border-[var(--border-hairline)]">
            <button
              type="button"
              onClick={() => setBmModalOpen(false)}
              className="kura-btn-secondary px-4 py-2 text-xs"
            >
              ยกเลิก
            </button>
            <button type="submit" className="kura-btn-primary px-5 py-2 text-xs">
              บันทึกบุ๊กมาร์ก
            </button>
          </div>
        </form>
      </Modal>

      {/* Document Modal */}
      <Modal
        open={docModalOpen}
        onClose={() => setDocModalOpen(false)}
        title={editingDoc ? 'แก้ไขไฟล์เอกสารสำคัญ' : 'เพิ่มไฟล์เอกสารสำคัญ'}
        subtitle="แนบไฟล์ PDF / รูปภาพ (สูงสุด 2MB ในเครื่อง) หรือใส่ลิงก์ Cloud Drive ได้"
      >
        <form onSubmit={handleSaveDocument} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                ชื่อเอกสาร *
              </label>
              <input
                type="text"
                required
                value={docTitle}
                onChange={(e) => setDocTitle(e.target.value)}
                placeholder="เช่น กรมธรรม์ประกันรถยนต์, ใบเสร็จ MacBook"
                className="kura-input"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                หมวดหมู่
              </label>
              <select
                value={docCategory}
                onChange={(e) => setDocCategory(e.target.value as DocumentCategory)}
                className="kura-input"
              >
                {(Object.keys(DOCUMENT_CATEGORY_META) as DocumentCategory[]).map((cat) => (
                  <option key={cat} value={cat}>
                    {DOCUMENT_CATEGORY_META[cat].label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Local File Picker */}
          <div className="rounded-lg border border-dashed border-[var(--border-strong)] bg-[var(--bg-subtle)] p-4 text-center space-y-2">
            <input
              ref={docFileInputRef}
              type="file"
              accept=".pdf,image/*"
              onChange={handleDocFilePicked}
              className="hidden"
            />
            {docFileName ? (
              <div className="text-xs">
                <div className="font-medium font-mono-num text-[var(--text-primary)]">
                  {docFileName} {docFileSize ? `(${formatFileSize(docFileSize)})` : ''}
                </div>
                <button
                  type="button"
                  onClick={() => docFileInputRef.current?.click()}
                  className="mt-1.5 text-[var(--text-secondary)] underline underline-offset-2"
                >
                  เปลี่ยนไฟล์แนบ
                </button>
              </div>
            ) : (
              <div>
                <button
                  type="button"
                  disabled={docUploading}
                  onClick={() => docFileInputRef.current?.click()}
                  className="kura-btn-secondary px-3.5 py-2 text-xs inline-flex items-center gap-1.5"
                >
                  <UploadSimple size={14} weight="bold" />
                  {docUploading ? 'กำลังอัปโหลดไฟล์...' : 'เลือกไฟล์ PDF หรือรูปภาพจากเครื่อง'}
                </button>
                <p className="mt-1.5 text-[11px] text-[var(--text-muted)]">
                  {authUser
                    ? 'อัปโหลดเข้า Supabase Private Storage ได้สูงสุด 10 MB'
                    : 'โหมด Local รองรับสูงสุด 2 MB (เข้าสู่ระบบ Supabase เพื่ออัปโหลดได้ถึง 10 MB)'}
                </p>
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
              หรือวางลิงก์ไฟล์ภายนอก (Google Drive / iCloud - ถ้ามี)
            </label>
            <input
              type="text"
              value={docExternalUrl}
              onChange={(e) => setDocExternalUrl(e.target.value)}
              placeholder="https://drive.google.com/..."
              className="kura-input font-mono-num text-xs"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                วันหมดอายุ / วันหมดประกัน (ถ้ามี)
              </label>
              <DatePicker
                value={docExpiryDate}
                onChange={setDocExpiryDate}
                allowClear
                placeholder="เลือกวันหมดอายุ"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                ผูกกับทรัพย์สิน (ถ้ามี)
              </label>
              <select
                value={docLinkedAssetId}
                onChange={(e) => setDocLinkedAssetId(e.target.value)}
                className="kura-input"
              >
                <option value="">— ไม่ผูกกับทรัพย์สิน —</option>
                {data.assets.map((as) => (
                  <option key={as.id} value={as.id}>
                    {as.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
              หมายเหตุ
            </label>
            <input
              type="text"
              value={docNotes}
              onChange={(e) => setDocNotes(e.target.value)}
              className="kura-input"
            />
          </div>

          <div className="pt-2 flex justify-end gap-2 border-t border-[var(--border-hairline)]">
            <button
              type="button"
              onClick={() => setDocModalOpen(false)}
              className="kura-btn-secondary px-4 py-2 text-xs"
            >
              ยกเลิก
            </button>
            <button type="submit" className="kura-btn-primary px-5 py-2 text-xs">
              บันทึกเอกสาร
            </button>
          </div>
        </form>
      </Modal>

      {/* Document Preview Modal */}
      <Modal
        open={Boolean(previewDoc)}
        onClose={() => {
          setPreviewDoc(null);
          setPreviewUrl(null);
        }}
        title={previewDoc?.title || 'พรีวิวเอกสาร'}
        subtitle={previewDoc?.fileName}
        maxWidthClass="sm:max-w-3xl"
      >
        {previewDoc && previewUrl && (
          <div className="space-y-3">
            {previewDoc.mimeType?.startsWith('image/') ? (
              <img
                src={previewUrl}
                alt={previewDoc.title}
                className="w-full max-h-[65dvh] object-contain rounded-md border border-[var(--border-hairline)]"
              />
            ) : previewDoc.mimeType?.includes('pdf') ? (
              <iframe
                src={previewUrl}
                title={previewDoc.title}
                className="w-full h-[65dvh] rounded-md border border-[var(--border-hairline)]"
              />
            ) : (
              <p className="text-xs text-[var(--text-secondary)]">
                ไม่รองรับการแสดงตัวอย่างไฟล์ชนิดนี้ กรุณากดดาวน์โหลดเพื่อเปิดดู
              </p>
            )}
            <div className="flex justify-end">
              <a
                href={previewUrl}
                target="_blank"
                rel="noopener noreferrer"
                download={previewDoc.fileName || previewDoc.title}
                className="kura-btn-primary px-4 py-2 text-xs inline-flex items-center gap-1.5"
              >
                <DownloadSimple size={14} weight="bold" />
                เปิด / ดาวน์โหลดไฟล์
              </a>
            </div>
          </div>
        )}
      </Modal>

      {/* Note Modal */}
      <Modal
        open={noteModalOpen}
        onClose={() => setNoteModalOpen(false)}
        title={editingNote ? 'แก้ไขบันทึกสำคัญ' : 'เพิ่มบันทึกสำคัญ / ข้อมูลด่วน'}
      >
        <form onSubmit={handleSaveNote} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                หัวข้อบันทึก *
              </label>
              <input
                type="text"
                required
                value={noteTitle}
                onChange={(e) => setNoteTitle(e.target.value)}
                className="kura-input"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                หมวดหมู่
              </label>
              <select
                value={noteCategory}
                onChange={(e) => setNoteCategory(e.target.value as NoteCategory)}
                className="kura-input"
              >
                {(Object.keys(NOTE_CATEGORY_META) as NoteCategory[]).map((cat) => (
                  <option key={cat} value={cat}>
                    {NOTE_CATEGORY_META[cat].label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
              ค่าสำหรับคัดลอกด่วน (เลขบัญชี / กรมธรรม์ / รหัส)
            </label>
            <input
              type="text"
              value={noteQuickCopy}
              onChange={(e) => setNoteQuickCopy(e.target.value)}
              className="kura-input font-mono-num"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
              รายละเอียด
            </label>
            <textarea
              rows={3}
              value={noteContent}
              onChange={(e) => setNoteContent(e.target.value)}
              className="kura-input"
            />
          </div>

          <div className="space-y-2 text-xs text-[var(--text-secondary)]">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={noteSensitive}
                onChange={(e) => setNoteSensitive(e.target.checked)}
              />
              ซ่อนข้อมูลเป็นความลับ (ต้องกดเปิดตาก่อนอ่าน)
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={notePinned}
                onChange={(e) => setNotePinned(e.target.checked)}
              />
              ปักหมุดไว้หน้าภาพรวม
            </label>
          </div>

          <div className="pt-2 flex justify-end gap-2 border-t border-[var(--border-hairline)]">
            <button
              type="button"
              onClick={() => setNoteModalOpen(false)}
              className="kura-btn-secondary px-4 py-2 text-xs"
            >
              ยกเลิก
            </button>
            <button type="submit" className="kura-btn-primary px-5 py-2 text-xs">
              บันทึก
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
