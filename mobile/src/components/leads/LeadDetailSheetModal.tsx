import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Switch,
  Linking,
  Platform,
} from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import {
  X,
  Phone,
  Mail,
  MessageSquare,
  Edit3,
  ArrowRightLeft,
  Paperclip,
  Clock,
  Upload,
  Trash2,
  ExternalLink,
  Send,
  Sparkles,
  FileText,
  RotateCcw,
} from 'lucide-react-native';
import { apiFetch, getDefaultApiBaseUrl } from '../../api/client';
import { useTheme } from '../../context/ThemeContext';
import { useAuth } from '../../context/AuthContext';
import { getStorageItem } from '../../utils/storage';
import { Card, Badge, Button, FieldInput, KeyboardModal } from '../ui/Primitives';
import {
  normalizeStage,
  getStageTone,
  getAllowedNextStages,
  getLeadPhone,
  getLeadValue,
  getScoreTier,
  parseTagsList,
  formatMoney,
} from '../../constants/leads';
import { confirmAction, notify } from '../../utils/feedback';
import { useI18n } from '../../i18n/I18nContext';

const TIMELINE_FILTERS = ['All', 'Note', 'Call', 'Email', 'Meeting', 'Status', 'Proposal'];
const DOC_TYPES = ['General', 'Proposal', 'Contract', 'Invoice', 'KYC / Scope'];

interface Props {
  visible: boolean;
  lead: any | null;
  onClose: () => void;
  onEdit: (lead: any) => void;
  onOpenStageTransition: (lead: any, nextStage: string) => void;
  onOpenAi: (lead: any) => void;
  onOpenProposal: (lead: any) => void;
  onOpenConvert: (lead: any) => void;
  onRecycleLead?: (lead: any) => void;
  onRefreshLeadList: () => void;
}

export const LeadDetailSheetModal: React.FC<Props> = ({
  visible,
  lead,
  onClose,
  onEdit,
  onOpenStageTransition,
  onOpenAi,
  onOpenProposal,
  onOpenConvert,
  onRecycleLead,
  onRefreshLeadList,
}) => {
  const { t: _t } = useI18n();
  const { user } = useAuth();
  const { colors } = useTheme();
  const currency = user?.currency_symbol || '₹';

  const [tab, setTab] = useState<'timeline' | 'attachments'>('timeline');
  const [timeline, setTimeline] = useState<any[]>([]);
  const [loadingTimeline, setLoadingTimeline] = useState(false);
  const [timelineFilter, setTimelineFilter] = useState('All');
  const [timelineSearch, setTimelineSearch] = useState('');

  // Quick activity composer
  const [actType, setActType] = useState<'Note' | 'Call' | 'Meeting' | 'Email'>('Note');
  const [callOutcome, setCallOutcome] = useState('Answered');
  const [details, setDetails] = useState('');
  const [sendEmailClient, setSendEmailClient] = useState(false);
  const [postingAct, setPostingAct] = useState(false);

  // Attachments
  const [attachments, setAttachments] = useState<any[]>([]);
  const [loadingAtt, setLoadingAtt] = useState(false);
  const [docType, setDocType] = useState('General');
  const [attDesc, setAttDesc] = useState('');
  const [uploadingAtt, setUploadingAtt] = useState(false);

  const loadTimeline = useCallback(async (leadId: number) => {
    setLoadingTimeline(true);
    try {
      const res = await apiFetch(`/lead-activities?lead_id=${leadId}&timeline=1`);
      if (res.success && Array.isArray(res.data)) {
        setTimeline(res.data);
      } else {
        const fb = await apiFetch(`/activities?lead_id=${leadId}`);
        if (fb.success && Array.isArray(fb.data)) setTimeline(fb.data);
      }
    } catch {
      // ignore
    } finally {
      setLoadingTimeline(false);
    }
  }, []);

  const loadAttachments = useCallback(async (leadId: number) => {
    setLoadingAtt(true);
    try {
      const res = await apiFetch(`/lead-attachments?lead_id=${leadId}`);
      if (res.success && Array.isArray(res.data)) setAttachments(res.data);
    } catch {
      // ignore
    } finally {
      setLoadingAtt(false);
    }
  }, []);

  useEffect(() => {
    if (!visible || !lead?.id) return;
    setTab('timeline');
    setDetails('');
    setSendEmailClient(false);
    loadTimeline(lead.id);
    loadAttachments(lead.id);
  }, [visible, lead?.id, loadTimeline, loadAttachments]);

  const handleLogActivity = async () => {
    if (!lead?.id || !details.trim()) {
      notify(_t("Validation"), _t("Please enter activity notes or details."));
      return;
    }
    setPostingAct(true);
    try {
      const finalDetails =
        actType === 'Call' ? `[Outcome: ${callOutcome}] ${details.trim()}` : details.trim();
      const res = await apiFetch('/lead-activities', {
        method: 'POST',
        body: JSON.stringify({
          lead_id: lead.id,
          activity_type: actType,
          details: finalDetails,
        }),
      });
      if (res.success) {
        if (sendEmailClient && lead.email) {
          await apiFetch('/send-lead-email', {
            method: 'POST',
            body: JSON.stringify({
              action: 'send_to_lead',
              lead_id: lead.id,
              template_key: 'lead_activity_update',
              activity_type: actType,
              details: finalDetails,
              currency_symbol: currency,
            }),
          }).catch(() => {});
        }
        setDetails('');
        await loadTimeline(lead.id);
        onRefreshLeadList();
      } else {
        notify(_t("Error"), res.error || 'Could not log activity.');
      }
    } catch {
      notify(_t("Error"), _t("Network error."));
    } finally {
      setPostingAct(false);
    }
  };

  const handleUploadAttachment = async () => {
    if (!lead?.id) return;
    try {
      const pick = await DocumentPicker.getDocumentAsync({ copyToCacheDirectory: true });
      if (pick.canceled || !pick.assets?.[0]) return;
      const asset = pick.assets[0];
      setUploadingAtt(true);

      const fd = new FormData();
      fd.append('lead_id', String(lead.id));
      fd.append('document_type', docType);
      if (attDesc.trim()) fd.append('description', attDesc.trim());

      const fileName = asset.name || `doc_${Date.now()}`;
      if (Platform.OS === 'web' && (asset as any).file) {
        fd.append('file', (asset as any).file);
      } else if (Platform.OS === 'web') {
        const blob = await fetch(asset.uri).then((r) => r.blob());
        fd.append('file', blob, fileName);
      } else {
        fd.append('file', {
          uri: asset.uri,
          name: fileName,
          type: asset.mimeType || 'application/octet-stream',
        } as any);
      }

      const res = await apiFetch('/lead-attachments', {
        method: 'POST',
        body: fd,
        skipJsonContentType: true,
      });
      if (res.success) {
        notify(_t("Uploaded"), _t("Attachment uploaded successfully."));
        setAttDesc('');
        loadAttachments(lead.id);
      } else {
        notify(_t("Upload Failed"), res.error || 'Could not upload file.');
      }
    } catch {
      notify(_t("Error"), _t("Upload failed."));
    } finally {
      setUploadingAtt(false);
    }
  };

  const handleOpenAttachment = async (att: any) => {
    const token = await getStorageItem('crm_token');
    const url = `${getDefaultApiBaseUrl()}/lead-attachments?action=download&id=${att.id}&token=${encodeURIComponent(token || '')}`;
    Linking.openURL(url).catch(() => notify(_t("Download"), _t("Unable to open attachment URL.")));
  };

  const handleDeleteAttachment = async (att: any) => {
    const ok = await confirmAction(_t("Delete File"), `Delete "${att.file_name}"?`, 'Delete', true);
    if (!ok) return;
    try {
      const res = await apiFetch(`/lead-attachments?id=${att.id}`, { method: 'DELETE' });
      if (res.success && lead?.id) {
        loadAttachments(lead.id);
      } else {
        notify(_t("Error"), res.error || 'Delete failed.');
      }
    } catch {
      notify(_t("Error"), _t("Network error."));
    }
  };

  const filteredTimeline = useMemo(() => {
    const q = timelineSearch.toLowerCase();
    return timeline.filter((item) => {
      const typeStr = String(item.activity_type || item.type || '').toLowerCase();
      if (timelineFilter !== 'All' && !typeStr.includes(timelineFilter.toLowerCase())) return false;
      if (q) {
        const blob = `${item.details || ''} ${item.activity_type || ''} ${item.agent_name || ''}`.toLowerCase();
        if (!blob.includes(q)) return false;
      }
      return true;
    });
  }, [timeline, timelineFilter, timelineSearch]);

  if (!lead) return null;

  const phone = getLeadPhone(lead);
  const val = getLeadValue(lead);
  const stage = normalizeStage(lead.status);
  const allowedNext = getAllowedNextStages(stage);
  const scoreTier = getScoreTier(lead.lead_score ?? lead.score);
  const tags = parseTagsList(lead.tags);

  return (
    <KeyboardModal visible={visible} onRequestClose={onClose}>
        <Card style={{ borderBottomLeftRadius: 0, borderBottomRightRadius: 0, maxHeight: '94%', paddingBottom: 24 }}>
          {/* Header */}
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8, marginBottom: 10 }}>
            <View style={{ flex: 1 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                <Text style={{ fontSize: 17, fontWeight: '700', color: colors.text }}>{lead.name}</Text>
                <Badge label={stage} tone={getStageTone(stage)} />
                <Badge label={`${scoreTier.label} (${lead.lead_score ?? 0})`} tone={scoreTier.tone} />
              </View>
              <Text style={{ fontSize: 12, color: colors.textMuted, marginTop: 2 }}>
                {formatMoney(val, currency)} • {lead.source || 'Direct'} {_t("• Rep:")} {lead.agent || 'Unassigned'}
              </Text>
              {lead.territory ? (
                <Text style={{ fontSize: 11, color: colors.textSubtle }}>{_t("Territory:")} {lead.territory}</Text>
              ) : null}
            </View>
            <TouchableOpacity onPress={onClose} style={{ padding: 4 }}>
              <X size={20} color={colors.textMuted} />
            </TouchableOpacity>
          </View>

          {/* Quick Comm + Action Tools Bar */}
          <ScrollView keyboardShouldPersistTaps="handled" horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, marginBottom: 12 }}>
            {phone ? (
              <Button
                title={_t("Call")}
                variant="outline"
                style={{ height: 32, paddingHorizontal: 10 }}
                icon={<Phone size={13} color={colors.success} />}
                onPress={() => Linking.openURL(`tel:${phone}`).catch(() => {})}
              />
            ) : null}
            {phone ? (
              <Button
                title={_t("WhatsApp")}
                variant="outline"
                style={{ height: 32, paddingHorizontal: 10 }}
                icon={<MessageSquare size={13} color={colors.success} />}
                onPress={() => Linking.openURL(`https://wa.me/${phone.replace(/\D/g, '')}`).catch(() => {})}
              />
            ) : null}
            {lead.email ? (
              <Button
                title={_t("Email")}
                variant="outline"
                style={{ height: 32, paddingHorizontal: 10 }}
                icon={<Mail size={13} color={colors.accent} />}
                onPress={() => Linking.openURL(`mailto:${lead.email}`).catch(() => {})}
              />
            ) : null}
            <Button
              title={_t("Edit")}
              variant="outline"
              style={{ height: 32, paddingHorizontal: 10 }}
              icon={<Edit3 size={13} color={colors.text} />}
              onPress={() => onEdit(lead)}
            />
            <Button
              title={_t("AI Insights")}
              variant="outline"
              style={{ height: 32, paddingHorizontal: 10 }}
              icon={<Sparkles size={13} color={colors.warning} />}
              onPress={() => onOpenAi(lead)}
            />
            <Button
              title={_t("Proposal")}
              variant="outline"
              style={{ height: 32, paddingHorizontal: 10 }}
              icon={<FileText size={13} color={colors.info} />}
              onPress={() => onOpenProposal(lead)}
            />
            {!lead.is_converted ? (
              <Button
                title={_t("Convert")}
                variant="outline"
                style={{ height: 32, paddingHorizontal: 10 }}
                icon={<ArrowRightLeft size={13} color={colors.accent} />}
                onPress={() => onOpenConvert(lead)}
              />
            ) : (
              <Badge label={_t("Converted")} tone="success" />
            )}
            {stage === 'Lost' && onRecycleLead ? (
              <Button
                title={_t("Recycle")}
                variant="outline"
                style={{ height: 32, paddingHorizontal: 10 }}
                icon={<RotateCcw size={13} color={colors.warning} />}
                onPress={() => onRecycleLead(lead)}
              />
            ) : null}
          </ScrollView>

          {/* Tags & Allowed Next Stage Transitions */}
          {tags.length > 0 ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 10 }}>
              {tags.map((tg) => (
                <Badge key={tg} label={tg} tone="neutral" />
              ))}
            </View>
          ) : null}

          <View style={{ marginBottom: 12, gap: 6 }}>
            <Text style={{ fontSize: 11, fontWeight: '700', color: colors.textSubtle, textTransform: 'uppercase' }}>
              {_t("Move Pipeline Stage (")}{stage})
            </Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              {allowedNext.map((next) => (
                <Button
                  key={next}
                  title={`Move → ${next}`}
                  variant={next === 'Closed' ? 'primary' : 'outline'}
                  style={{ height: 32, paddingHorizontal: 10 }}
                  onPress={() => onOpenStageTransition(lead, next)}
                />
              ))}
            </View>
          </View>

          {/* Timeline vs Attachments Tab Switcher */}
          <View style={{ flexDirection: 'row', gap: 8, marginBottom: 12 }}>
            <Button
              title={`Timeline (${timeline.length})`}
              variant={tab === 'timeline' ? 'primary' : 'outline'}
              style={{ flex: 1, height: 36 }}
              icon={<Clock size={14} color={tab === 'timeline' ? colors.primaryText : colors.text} />}
              onPress={() => setTab('timeline')}
            />
            <Button
              title={`Files (${attachments.length})`}
              variant={tab === 'attachments' ? 'primary' : 'outline'}
              style={{ flex: 1, height: 36 }}
              icon={<Paperclip size={14} color={tab === 'attachments' ? colors.primaryText : colors.text} />}
              onPress={() => setTab('attachments')}
            />
          </View>

          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 12, paddingBottom: 20 }} showsVerticalScrollIndicator={false}>
            {tab === 'timeline' ? (
              <>
                {/* Activity Composer */}
                <Card style={{ gap: 10, backgroundColor: colors.cardMuted }}>
                  <Text style={{ fontSize: 12, fontWeight: '700', color: colors.text }}>{_t("Log Touchpoint / Activity")}</Text>
                  <View style={{ flexDirection: 'row', gap: 6 }}>
                    {(['Note', 'Call', 'Meeting', 'Email'] as const).map((t) => (
                      <Button
                        key={t}
                        title={t}
                        variant={actType === t ? 'primary' : 'outline'}
                        style={{ flex: 1, height: 30, paddingHorizontal: 4 }}
                        onPress={() => setActType(t)}
                      />
                    ))}
                  </View>

                  {actType === 'Call' ? (
                    <ScrollView keyboardShouldPersistTaps="handled" horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                      {['Answered', 'No Answer', 'Voicemail', 'Follow-up Scheduled'].map((oc) => (
                        <Button
                          key={oc}
                          title={oc}
                          variant={callOutcome === oc ? 'primary' : 'outline'}
                          style={{ height: 28, paddingHorizontal: 8 }}
                          onPress={() => setCallOutcome(oc)}
                        />
                      ))}
                    </ScrollView>
                  ) : null}

                  <FieldInput
                    value={details}
                    onChangeText={setDetails}
                    placeholder={`Log ${actType.toLowerCase()} summary or next steps...`}
                    multiline
                  />

                  {lead.email ? (
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                      <Text style={{ fontSize: 11, color: colors.textMuted, flex: 1 }}>
                        {_t("Notify client via email (")}{lead.email})
                      </Text>
                      <Switch value={sendEmailClient} onValueChange={setSendEmailClient} />
                    </View>
                  ) : null}

                  <Button
                    title={`Log ${actType}`}
                    loading={postingAct}
                    onPress={handleLogActivity}
                    icon={<Send size={13} color={colors.primaryText} />}
                  />
                </Card>

                {/* Filter & Search Timeline */}
                <FieldInput
                  value={timelineSearch}
                  onChangeText={setTimelineSearch}
                  placeholder={_t("Search interaction history...")}
                />
                <ScrollView keyboardShouldPersistTaps="handled" horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                  {TIMELINE_FILTERS.map((tf) => (
                    <Button
                      key={tf}
                      title={tf}
                      variant={timelineFilter === tf ? 'primary' : 'outline'}
                      style={{ height: 28, paddingHorizontal: 10 }}
                      onPress={() => setTimelineFilter(tf)}
                    />
                  ))}
                </ScrollView>

                {loadingTimeline ? (
                  <Text style={{ fontSize: 12, color: colors.textMuted, textAlign: 'center' }}>{_t("Loading timeline...")}</Text>
                ) : filteredTimeline.length === 0 ? (
                  <Text style={{ fontSize: 12, color: colors.textMuted, textAlign: 'center' }}>{_t("No activity logged yet.")}</Text>
                ) : (
                  filteredTimeline.map((item, idx) => (
                    <Card key={item.id || idx} style={{ gap: 4 }}>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                        <Badge label={item.activity_type || item.type || 'Activity'} tone="info" />
                        <Text style={{ fontSize: 10, color: colors.textSubtle }}>{item.logged_at || item.created_at}</Text>
                      </View>
                      <Text style={{ fontSize: 12, color: colors.text, marginTop: 2 }}>{item.details}</Text>
                      <Text style={{ fontSize: 10, color: colors.textSubtle }}>{_t("By:")} {item.agent_name || 'System'}</Text>
                    </Card>
                  ))
                )}
              </>
            ) : (
              <>
                {/* Upload Attachment Box */}
                <Card style={{ gap: 10, backgroundColor: colors.cardMuted }}>
                  <Text style={{ fontSize: 12, fontWeight: '700', color: colors.text }}>{_t("Upload Document / File")}</Text>
                  <ScrollView keyboardShouldPersistTaps="handled" horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                    {DOC_TYPES.map((dt) => (
                      <Button
                        key={dt}
                        title={dt}
                        variant={docType === dt ? 'primary' : 'outline'}
                        style={{ height: 28, paddingHorizontal: 8 }}
                        onPress={() => setDocType(dt)}
                      />
                    ))}
                  </ScrollView>
                  <FieldInput
                    value={attDesc}
                    onChangeText={setAttDesc}
                    placeholder={_t("Optional note about file...")}
                  />
                  <Button
                    title={_t("Pick & Upload File")}
                    loading={uploadingAtt}
                    icon={<Upload size={14} color={colors.primaryText} />}
                    onPress={handleUploadAttachment}
                  />
                </Card>

                {loadingAtt ? (
                  <Text style={{ fontSize: 12, color: colors.textMuted, textAlign: 'center' }}>{_t("Loading files...")}</Text>
                ) : attachments.length === 0 ? (
                  <Text style={{ fontSize: 12, color: colors.textMuted, textAlign: 'center' }}>{_t("No attachments uploaded.")}</Text>
                ) : (
                  attachments.map((att) => (
                    <Card key={att.id} style={{ gap: 8 }}>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                        <View style={{ flex: 1 }}>
                          <Text style={{ fontSize: 13, fontWeight: '700', color: colors.text }} numberOfLines={1}>
                            {att.file_name}
                          </Text>
                          <Text style={{ fontSize: 11, color: colors.textSubtle }}>
                            {att.document_type || 'General'} • {att.file_size_formatted || ''} • {att.uploaded_by}
                          </Text>
                        </View>
                      </View>
                      {att.description ? (
                        <Text style={{ fontSize: 12, color: colors.textMuted }}>{att.description}</Text>
                      ) : null}
                      <View style={{ flexDirection: 'row', gap: 8 }}>
                        <Button
                          title={_t("Download / View")}
                          variant="outline"
                          style={{ flex: 1, height: 32 }}
                          icon={<ExternalLink size={13} color={colors.accent} />}
                          onPress={() => handleOpenAttachment(att)}
                        />
                        <Button
                          title={_t("Delete")}
                          variant="outline"
                          style={{ height: 32, paddingHorizontal: 12 }}
                          icon={<Trash2 size={13} color={colors.danger} />}
                          onPress={() => handleDeleteAttachment(att)}
                        />
                      </View>
                    </Card>
                  ))
                )}
              </>
            )}
          </ScrollView>
        </Card>
    </KeyboardModal>
  );
};
