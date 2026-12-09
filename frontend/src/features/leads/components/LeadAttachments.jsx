import React, { useState, useEffect, useRef } from 'react';
import { 
  Paperclip, Upload, FileText, Image, FileSpreadsheet, FileArchive, 
  File, Download, Trash2, ExternalLink, AlertCircle, Check, Loader2, Plus, X
} from 'lucide-react';
import { apiBaseUrl, crmFetch } from '../../../utils/env.js';
import { Button } from '../../../components/ui';
import { useI18n } from '../../../i18n/I18nContext';

const DOCUMENT_TYPES = [
  'General',
  'Proposal',
  'Contract',
  'Requirement Doc',
  'Quotation',
  'Invoice / Receipt',
  'Photo / Screenshot'
];

const getFileIcon = (fileName = '', fileType = '') => {
  const ext = fileName.split('.').pop().toLowerCase();
  const type = fileType.toLowerCase();

  if (ext === 'pdf' || type.includes('pdf')) {
    return <FileText className="h-5 w-5 text-red-500" />;
  }
  if (['doc', 'docx', 'rtf'].includes(ext) || type.includes('word')) {
    return <FileText className="h-5 w-5 text-blue-600" />;
  }
  if (['xls', 'xlsx', 'csv'].includes(ext) || type.includes('sheet') || type.includes('excel')) {
    return <FileSpreadsheet className="h-5 w-5 text-emerald-600" />;
  }
  if (['jpg', 'jpeg', 'png', 'webp', 'gif', 'svg'].includes(ext) || type.includes('image')) {
    return <Image className="h-5 w-5 text-purple-600" />;
  }
  if (['zip', 'rar', '7z', 'tar', 'gz'].includes(ext) || type.includes('zip') || type.includes('compressed')) {
    return <FileArchive className="h-5 w-5 text-amber-600" />;
  }
  return <File className="h-5 w-5 text-neutral-500" />;
};

const LeadAttachments = ({ leadId, leadName = 'Lead', onCountChange = null }) => {
  const { t: _t } = useI18n();
  const [attachments, setAttachments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [errorMsg, setErrorMsg] = useState(null);
  const [successMsg, setSuccessMsg] = useState(null);

  // Form State
  const [selectedFile, setSelectedFile] = useState(null);
  const [documentType, setDocumentType] = useState('General');
  const [description, setDescription] = useState('');
  const [isDragOver, setIsDragOver] = useState(false);
  const fileInputRef = useRef(null);

  const fetchAttachments = async () => {
    if (!leadId) return;
    setLoading(true);
    try {
      const res = await crmFetch(`${apiBaseUrl}/lead-attachments?lead_id=${leadId}`);
      const data = await res.json();
      if (data.success && Array.isArray(data.data)) {
        setAttachments(data.data);
        if (onCountChange) onCountChange(data.data.length);
      } else {
        setAttachments([]);
        if (onCountChange) onCountChange(0);
      }
    } catch (err) {
      console.error('Error fetching lead attachments:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAttachments();
  }, [leadId]);

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      setSelectedFile(file);
      setErrorMsg(null);
    }
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    setIsDragOver(true);
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    setIsDragOver(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      setSelectedFile(file);
      setErrorMsg(null);
    }
  };

  const handleUploadSubmit = async (e) => {
    e.preventDefault();
    if (!selectedFile) {
      setErrorMsg('Please select a file to upload.');
      return;
    }

    setUploading(true);
    setErrorMsg(null);

    const formData = new FormData();
    formData.append('lead_id', leadId);
    formData.append('file', selectedFile);
    formData.append('document_type', documentType);
    if (description.trim()) {
      formData.append('description', description.trim());
    }

    try {
      const token = localStorage.getItem('crm_token');
      const headers = {};
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }

      const res = await fetch(`${apiBaseUrl}/lead-attachments`, {
        method: 'POST',
        headers,
        body: formData
      });
      const data = await res.json();

      if (data.success) {
        setSuccessMsg('Document attached successfully!');
        setTimeout(() => setSuccessMsg(null), 3000);
        setSelectedFile(null);
        setDescription('');
        setDocumentType('General');
        if (fileInputRef.current) fileInputRef.current.value = '';
        fetchAttachments();
      } else {
        setErrorMsg(data.error || 'Failed to upload document.');
      }
    } catch (err) {
      setErrorMsg('Network error uploading document.');
    } finally {
      setUploading(false);
    }
  };

  const handleDeleteAttachment = async (attachmentId, fileName) => {
    if (!window.confirm(`Are you sure you want to delete "${fileName}"?`)) return;

    try {
      const res = await crmFetch(`${apiBaseUrl}/lead-attachments?id=${attachmentId}`, {
        method: 'DELETE'
      });
      const data = await res.json();
      if (data.success) {
        setSuccessMsg('Attachment removed.');
        setTimeout(() => setSuccessMsg(null), 3000);
        fetchAttachments();
      } else {
        setErrorMsg(data.error || 'Failed to delete attachment.');
      }
    } catch (err) {
      setErrorMsg('Network error deleting attachment.');
    }
  };

  const handleDownload = (att) => {
    const token = localStorage.getItem('crm_token');
    const downloadUrl = `${apiBaseUrl}/lead-attachments?action=download&id=${att.id}&token=${encodeURIComponent(token || '')}`;
    
    // Create temporary link to trigger native browser download
    const link = document.createElement('a');
    link.href = downloadUrl;
    link.setAttribute('download', att.file_name);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-4 text-xs">
      {/* Upload Zone */}
      <form onSubmit={handleUploadSubmit} className="space-y-3">
        <div
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
          className={`border-2 border-dashed rounded-xl p-4 text-center cursor-pointer transition-all ${
            isDragOver 
              ? 'border-blue-500 bg-blue-50/50 scale-[1.01]' 
              : selectedFile
                ? 'border-emerald-400 bg-emerald-50/30'
                : 'border-neutral-300 hover:border-neutral-400 bg-neutral-50/60'
          }`}
        >
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFileChange}
            className="hidden"
            accept=".pdf,.doc,.docx,.xls,.xlsx,.csv,.ppt,.pptx,.jpg,.jpeg,.png,.webp,.gif,.svg,.txt,.zip,.rar"
          />

          <div className="flex flex-col items-center justify-center gap-1.5 pointer-events-none">
            <div className={`h-8 w-8 rounded-full flex items-center justify-center ${
              selectedFile ? 'bg-emerald-100 text-emerald-700' : 'bg-neutral-200 text-neutral-600'
            }`}>
              <Upload className="h-4 w-4" />
            </div>

            {selectedFile ? (
              <div className="text-center">
                <span className="font-semibold text-emerald-900 block truncate max-w-[260px]">
                  {selectedFile.name}
                </span>
                <span className="text-[11px] text-emerald-700">
                  {(selectedFile.size / 1024 / 1024).toFixed(2)} {_t("MB • Ready to attach")}
                </span>
              </div>
            ) : (
              <div>
                <span className="font-semibold text-neutral-800 block text-xs">
                  {_t("Click to upload or drag & drop files")}
                </span>
                <span className="text-[10px] text-neutral-400 block mt-0.5">
                  {_t("PDF, DOCX, XLSX, images, contracts (max 25MB)")}
                </span>
              </div>
            )}
          </div>
        </div>

        {selectedFile && (
          <div className="p-3 bg-white border border-neutral-200 rounded-xl space-y-2.5 shadow-2xs animate-in fade-in duration-150">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-neutral-700 uppercase tracking-wider">
                {_t("Document Details")}
              </span>
              <button
                type="button"
                onClick={() => { setSelectedFile(null); if (fileInputRef.current) fileInputRef.current.value = ''; }}
                className="text-neutral-400 hover:text-neutral-600 p-0.5"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div>
                <label className="text-[10px] text-neutral-500 font-medium block mb-1">
                  {_t("Document Category")}
                </label>
                <select
                  value={documentType}
                  onChange={(e) => setDocumentType(e.target.value)}
                  className="w-full text-xs rounded-lg border border-neutral-300 p-1.5 bg-white focus:outline-none focus:ring-1 focus:ring-neutral-900"
                >
                  {DOCUMENT_TYPES.map(dt => (
                    <option key={dt} value={dt}>{dt}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-[10px] text-neutral-500 font-medium block mb-1">
                  {_t("Note / Version (Optional)")}
                </label>
                <input
                  type="text"
                  placeholder={_t("e.g. Signed contract v1.2")}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full text-xs rounded-lg border border-neutral-300 p-1.5 focus:outline-none focus:ring-1 focus:ring-neutral-900"
                />
              </div>
            </div>

            <Button
              type="submit"
              disabled={uploading}
              className="w-full h-8 text-xs gap-1.5 shadow-xs"
            >
              {uploading ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>{_t("Uploading...")}</span>
                </>
              ) : (
                <>
                  <Check className="h-3.5 w-3.5" />
                  <span>{_t("Attach to")} {leadName}</span>
                </>
              )}
            </Button>
          </div>
        )}
      </form>

      {/* Notifications */}
      {errorMsg && (
        <div className="p-2.5 bg-red-50 border border-red-200 rounded-lg text-[11px] text-red-700 flex items-center gap-2">
          <AlertCircle className="h-3.5 w-3.5 flex-shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}
      {successMsg && (
        <div className="p-2.5 bg-emerald-50 border border-emerald-200 rounded-lg text-[11px] text-emerald-800 flex items-center gap-2">
          <Check className="h-3.5 w-3.5 flex-shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Attachment List */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <h4 className="text-xs font-semibold text-neutral-800 uppercase tracking-wider flex items-center gap-1.5">
            <Paperclip className="h-3.5 w-3.5 text-neutral-500" />
            <span>{_t("Attached Files (")}{attachments.length})</span>
          </h4>
        </div>

        {loading ? (
          <div className="py-6 text-center text-neutral-400">{_t("Loading attachments...")}</div>
        ) : attachments.length === 0 ? (
          <div className="py-6 text-center bg-neutral-50/50 rounded-xl border border-dashed border-neutral-200">
            <Paperclip className="h-6 w-6 text-neutral-300 mx-auto mb-1.5" />
            <p className="text-neutral-500 font-medium">{_t("No documents attached yet.")}</p>
            <p className="text-[10px] text-neutral-400 mt-0.5">
              {_t("Upload proposals, quotations, contracts or requirement briefs above.")}
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {attachments.map((att) => (
              <div
                key={att.id}
                className="p-3 bg-white hover:bg-neutral-50/80 border border-neutral-200/80 rounded-xl transition-all shadow-2xs flex items-center justify-between gap-3 group"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="p-2 rounded-lg bg-neutral-50 border border-neutral-200/60 flex-shrink-0">
                    {getFileIcon(att.file_name, att.file_type)}
                  </div>

                  <div className="min-w-0">
                    <span className="font-semibold text-neutral-900 block truncate max-w-[190px] sm:max-w-[240px]" title={att.file_name}>
                      {att.file_name}
                    </span>
                    <div className="flex items-center gap-1.5 text-[10px] text-neutral-400 mt-0.5">
                      <span className="px-1.5 py-0.2 rounded font-medium bg-neutral-100 text-neutral-700 border border-neutral-200">
                        {att.document_type || 'General'}
                      </span>
                      <span>•</span>
                      <span>{att.file_size_formatted}</span>
                      <span>•</span>
                      <span>{att.uploaded_by}</span>
                    </div>
                    {att.description && (
                      <p className="text-[10px] text-neutral-500 italic mt-0.5 truncate max-w-[220px]">
                        "{att.description}"
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1 flex-shrink-0">
                  <button
                    type="button"
                    onClick={() => handleDownload(att)}
                    className="p-1.5 text-neutral-500 hover:text-blue-600 hover:bg-blue-50 rounded-md transition-colors cursor-pointer"
                    title={_t("Download file")}
                  >
                    <Download className="h-4 w-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDeleteAttachment(att.id, att.file_name)}
                    className="p-1.5 text-neutral-400 hover:text-red-600 hover:bg-red-50 rounded-md transition-colors cursor-pointer"
                    title={_t("Delete attachment")}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default LeadAttachments;

