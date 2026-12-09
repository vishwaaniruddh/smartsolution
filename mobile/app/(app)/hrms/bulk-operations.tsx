import React, { useState } from 'react';
import { View, Text, ScrollView } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { Upload, Download, CheckCircle2, Users, Clock, Wallet, Calendar, ShieldAlert } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { apiFetch } from '../../../src/api/client';
import { useAuth } from '../../../src/context/AuthContext';
import { useTheme } from '../../../src/context/ThemeContext';
import { Card, Badge, Button, KpiCard } from '../../../src/components/ui/Primitives';
import { parseCsvText, getLocalDateString } from '../../../src/constants/hrms';
import { exportCsvContent, notify } from '../../../src/utils/feedback';
import { useI18n } from '../../../src/i18n/I18nContext';

const emailOk = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e.trim());

export default function HRMSBulkOperationsScreen() {
  const { t: _t } = useI18n();
  const router = useRouter();
  const { user } = useAuth();
  const { colors } = useTheme();
  const isAdmin = ['Admin', 'Manager'].includes(user?.role || '');

  const [parsedRows, setParsedRows] = useState<any[]>([]);
  const [summary, setSummary] = useState<{ imported: number; errors: string[] } | null>(null);
  const [importing, setImporting] = useState(false);

  if (!isAdmin) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg, justifyContent: 'center', padding: 20 }}>
        <Card style={{ alignItems: 'center', gap: 12, paddingVertical: 28 }}>
          <ShieldAlert size={36} color={colors.warning} />
          <Text style={{ fontSize: 16, fontWeight: '800', color: colors.text }}>{_t("Restricted Access")}</Text>
          <Text style={{ fontSize: 13, color: colors.textMuted, textAlign: 'center' }}>
            {_t("Bulk Employee Onboarding is available to HR Admins & Managers only.")}
          </Text>
          <Button title={_t("Back to HR Dashboard")} onPress={() => router.replace('/(app)/hrms' as any)} />
        </Card>
      </View>
    );
  }

  const handleDownloadTemplate = async () => {
    const csv = [
      'first_name,last_name,email,phone,gender,date_of_joining,employment_type,department,designation,address,bank_name,account_number,ifsc_code,pan_number',
      'Aarav,Patel,aarav.patel@company.com,+91 9876543210,Male,2026-04-01,Full-time,Engineering,Software Engineer,Mumbai MH,HDFC Bank,501001234567,HDFC0000123,ABCDE1234F',
    ].join('\n');
    await exportCsvContent('bulk_employee_import_template.csv', csv);
  };

  const handlePickFile = async () => {
    try {
      const picked = await DocumentPicker.getDocumentAsync({
        type: ['text/csv', 'text/plain', 'text/comma-separated-values', '*/*'],
        copyToCacheDirectory: true,
      });
      if (picked.canceled || !picked.assets || !picked.assets[0]) return;
      const text = await fetch(picked.assets[0].uri).then((r) => r.text());
      const rows = parseCsvText(text);
      if (rows.length === 0) {
        notify(_t("Empty File"), _t("No employee rows detected in CSV file."));
        return;
      }

      const validated = rows.map((r, idx) => {
        const first_name = r.firstname || r.first || '';
        const last_name = r.lastname || r.last || '';
        const email = r.email || r.emailid || r.emailaddress || '';
        const phone = r.phone || r.phonenumber || r.contact || r.contactno || '';
        const reasons: string[] = [];
        if (!first_name) reasons.push('Missing first_name');
        if (!last_name) reasons.push('Missing last_name');
        if (!email || !emailOk(email)) reasons.push('Invalid email');
        if (phone && phone.replace(/\D/g, '').length < 7) reasons.push('Phone < 7 digits');

        return {
          rowNum: idx + 1,
          isValid: reasons.length === 0,
          error: reasons.join(', '),
          record: {
            first_name,
            last_name,
            email,
            phone,
            gender: r.gender || 'Other',
            date_of_joining: r.dateofjoining || r.joiningdate || getLocalDateString(),
            employment_type: r.employmenttype || r.type || 'Full-time',
            department: r.department || '',
            designation: r.designation || '',
            address: r.address || '',
            bank_name: r.bankname || '',
            account_number: r.accountnumber || r.accountno || '',
            ifsc_code: r.ifsccode || r.ifsc || '',
            pan_number: r.pannumber || r.pan || '',
          },
        };
      });

      setParsedRows(validated);
      setSummary(null);
    } catch {
      notify(_t("Error"), _t("Could not read CSV file."));
    }
  };

  const validRecords = parsedRows.filter((r) => r.isValid).map((r) => r.record);
  const invalidCount = parsedRows.length - validRecords.length;

  const handleConfirmImport = async () => {
    if (validRecords.length === 0) return;
    setImporting(true);
    try {
      const res = await apiFetch('/hrms/bulk', {
        method: 'POST',
        body: JSON.stringify({ employees: validRecords }),
      });
      if (res.success) {
        setSummary({
          imported: Number(res.imported || validRecords.length),
          errors: Array.isArray(res.errors) ? res.errors : [],
        });
        setParsedRows([]);
        notify(_t("Imported"), res.message || `Imported ${res.imported || validRecords.length} employees.`);
      } else {
        notify(_t("Import Failed"), res.error || 'Bulk import failed.');
      }
    } finally {
      setImporting(false);
    }
  };

  return (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 36 }}
    >
      <Text style={{ fontSize: 18, fontWeight: '800', color: colors.text }}>{_t("HRMS Bulk Operations")}</Text>

      {/* Bulk Employee CSV Import Card */}
      <Card style={{ gap: 10 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Users size={18} color={colors.accent} />
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 15, fontWeight: '800', color: colors.text }}>{_t("Bulk Employee Onboarding")}</Text>
            <Text style={{ fontSize: 11, color: colors.textMuted }}>
              {_t("Import employees with auto dept/role resolution & leave balances via CSV")}
            </Text>
          </View>
        </View>

        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Button
            title={_t("CSV Template")}
            variant="outline"
            style={{ flex: 1 }}
            icon={<Download size={14} color={colors.text} />}
            onPress={handleDownloadTemplate}
          />
          <Button
            title={_t("Pick CSV File")}
            style={{ flex: 1 }}
            icon={<Upload size={14} color={colors.primaryText} />}
            onPress={handlePickFile}
          />
        </View>

        {parsedRows.length > 0 ? (
          <>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <KpiCard label={_t("Total Rows")} value={parsedRows.length} />
              <KpiCard label={_t("Valid")} value={validRecords.length} />
              <KpiCard label={_t("Invalid")} value={invalidCount} />
            </View>

            {parsedRows.slice(0, 15).map((r) => (
              <Card key={r.rowNum} style={{ flexDirection: 'row', justifyContent: 'space-between', padding: 10 }}>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 12, fontWeight: '700', color: colors.text }}>
                    #{r.rowNum} {r.record.first_name} {r.record.last_name} ({r.record.email})
                  </Text>
                  <Text style={{ fontSize: 11, color: r.isValid ? colors.textMuted : colors.danger }}>
                    {r.isValid ? `${r.record.department || 'General'} • ${r.record.designation || 'Staff'}` : r.error}
                  </Text>
                </View>
                <Badge label={r.isValid ? 'Valid' : 'Skip'} tone={r.isValid ? 'success' : 'danger'} />
              </Card>
            ))}

            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Button title={_t("Clear")} variant="outline" style={{ flex: 1 }} onPress={() => setParsedRows([])} />
              <Button
                title={`Confirm Import (${validRecords.length})`}
                loading={importing}
                disabled={validRecords.length === 0}
                icon={<CheckCircle2 size={14} color={colors.primaryText} />}
                style={{ flex: 2 }}
                onPress={handleConfirmImport}
              />
            </View>
          </>
        ) : null}

        {summary ? (
          <Card style={{ backgroundColor: colors.successBg, gap: 4 }}>
            <Text style={{ fontSize: 13, fontWeight: '800', color: colors.success }}>
              {_t("Imported")} {summary.imported} {_t("employee record(s).")}
            </Text>
            {summary.errors.map((err, i) => (
              <Text key={i} style={{ fontSize: 11, color: colors.danger }}>
                • {err}
              </Text>
            ))}
          </Card>
        ) : null}
      </Card>

      {/* Hub Quick Links */}
      <Card style={{ gap: 8 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Clock size={16} color={colors.info} />
          <Text style={{ fontSize: 14, fontWeight: '700', color: colors.text }}>{_t("Bulk Attendance & Punch Logs")}</Text>
        </View>
        <Text style={{ fontSize: 12, color: colors.textMuted }}>
          {_t("Use the CSV / Biometric punch importer inside Attendance Roster.")}
        </Text>
        <Button title={_t("Open Attendance Importer")} variant="outline" onPress={() => router.push('/(app)/hrms/attendance' as any)} />
      </Card>

      <Card style={{ gap: 8 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Wallet size={16} color={colors.success} />
          <Text style={{ fontSize: 14, fontWeight: '700', color: colors.text }}>{_t("Batch Payroll & Package Clone")}</Text>
        </View>
        <Text style={{ fontSize: 12, color: colors.textMuted }}>
          {_t("Run monthly batch salary calculations or 1-click assign salary packages across staff.")}
        </Text>
        <Button title={_t("Open Payroll Engine")} variant="outline" onPress={() => router.push('/(app)/hrms/payroll' as any)} />
      </Card>

      <Card style={{ gap: 6, opacity: 0.72 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Calendar size={16} color={colors.textMuted} />
            <Text style={{ fontSize: 14, fontWeight: '700', color: colors.text }}>{_t("Annual Leave Carryover Reset")}</Text>
          </View>
          <Badge label={_t("Planned")} tone="neutral" />
        </View>
        <Text style={{ fontSize: 12, color: colors.textMuted }}>
          {_t("Scheduled annual balance rollover & quota carry-forward tool.")}
        </Text>
      </Card>
    </ScrollView>
  );
}
