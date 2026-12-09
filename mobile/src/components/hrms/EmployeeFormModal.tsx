import React, { useState, useEffect, useMemo } from 'react';
import { View, Text, ScrollView, TouchableOpacity } from 'react-native';
import { X, Save } from 'lucide-react-native';
import { apiFetch } from '../../api/client';
import { useTheme } from '../../context/ThemeContext';
import { Card, Button, FieldInput, KeyboardModal } from '../ui/Primitives';
import {
  BLOOD_GROUPS,
  EMPLOYEE_STATUSES,
  EMPLOYMENT_TYPES,
  GENDER_OPTIONS,
  getLocalDateString,
} from '../../constants/hrms';
import { notify } from '../../utils/feedback';
import { useI18n } from '../../i18n/I18nContext';

interface Props {
  visible: boolean;
  employee: any | null;
  departments: any[];
  designations: any[];
  managers: any[];
  onClose: () => void;
  onSaved: () => void;
}

const isEmailOk = (email: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
const isPhoneOk = (phone: string) => {
  const digits = phone.replace(/\D/g, '').length;
  return digits >= 7 && digits <= 15 && /^\+?[0-9\s\-()]+$/.test(phone.trim());
};

export const EmployeeFormModal: React.FC<Props> = ({
  visible,
  employee,
  departments,
  designations,
  managers,
  onClose,
  onSaved,
}) => {
  const { t: _t } = useI18n();
  const { colors } = useTheme();
  const isEdit = Boolean(employee?.id);

  const [section, setSection] = useState<'basic' | 'job' | 'bank'>('basic');
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    first_name: '',
    last_name: '',
    email: '',
    phone: '',
    gender: 'Male',
    dob: '',
    blood_group: 'O+',
    address: '',
    department_id: '',
    designation_id: '',
    reporting_manager_id: '',
    date_of_joining: getLocalDateString(),
    employment_type: 'Full-time',
    status: 'Active',
    bank_name: '',
    account_number: '',
    ifsc_code: '',
    pan_number: '',
  });

  useEffect(() => {
    if (!visible) return;
    setSection('basic');
    if (employee) {
      const bank = employee.bank_details || {};
      setForm({
        first_name: employee.first_name || '',
        last_name: employee.last_name || '',
        email: employee.email || '',
        phone: employee.phone || '',
        gender: employee.gender || 'Male',
        dob: employee.dob || '',
        blood_group: employee.blood_group || 'O+',
        address: employee.address || '',
        department_id: employee.department_id ? String(employee.department_id) : '',
        designation_id: employee.designation_id ? String(employee.designation_id) : '',
        reporting_manager_id: employee.reporting_manager_id ? String(employee.reporting_manager_id) : '',
        date_of_joining: employee.date_of_joining || getLocalDateString(),
        employment_type: employee.employment_type || 'Full-time',
        status: employee.status || 'Active',
        bank_name: bank.bank_name || employee.bank_name || '',
        account_number: bank.account_number || employee.account_number || '',
        ifsc_code: bank.ifsc_code || employee.ifsc_code || '',
        pan_number: bank.pan_number || employee.pan_number || '',
      });
    } else {
      setForm({
        first_name: '',
        last_name: '',
        email: '',
        phone: '',
        gender: 'Male',
        dob: '',
        blood_group: 'O+',
        address: '',
        department_id: departments[0]?.id ? String(departments[0].id) : '',
        designation_id: '',
        reporting_manager_id: '',
        date_of_joining: getLocalDateString(),
        employment_type: 'Full-time',
        status: 'Active',
        bank_name: '',
        account_number: '',
        ifsc_code: '',
        pan_number: '',
      });
    }
  }, [visible, employee, departments]);

  const filteredDesignations = useMemo(() => {
    if (!form.department_id) return designations;
    return designations.filter((d) => !d.department_id || String(d.department_id) === form.department_id);
  }, [designations, form.department_id]);

  const handleSave = async () => {
    if (!form.first_name.trim() || !form.last_name.trim()) {
      setSection('basic');
      notify(_t("Validation"), _t("First Name and Last Name are required."));
      return;
    }
    if (!isEmailOk(form.email)) {
      setSection('basic');
      notify(_t("Validation"), _t("Please enter a valid work email address."));
      return;
    }
    if (!isPhoneOk(form.phone)) {
      setSection('basic');
      notify(_t("Validation"), _t("Please enter a valid phone number (7–15 digits)."));
      return;
    }

    setSaving(true);
    try {
      const payload = {
        ...(isEdit ? { id: employee.id } : {}),
        first_name: form.first_name.trim(),
        last_name: form.last_name.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        gender: form.gender,
        dob: form.dob.trim() || null,
        blood_group: form.blood_group,
        address: form.address.trim(),
        department_id: form.department_id ? Number(form.department_id) : null,
        designation_id: form.designation_id ? Number(form.designation_id) : null,
        reporting_manager_id: form.reporting_manager_id ? Number(form.reporting_manager_id) : null,
        date_of_joining: form.date_of_joining.trim() || null,
        employment_type: form.employment_type,
        status: form.status,
        bank_name: form.bank_name.trim(),
        account_number: form.account_number.trim(),
        ifsc_code: form.ifsc_code.trim().toUpperCase(),
        pan_number: form.pan_number.trim().toUpperCase(),
      };

      const res = await apiFetch('/hrms/employees', {
        method: isEdit ? 'PUT' : 'POST',
        body: JSON.stringify(payload),
      });

      if (res.success) {
        notify(_t("Saved"), res.message || (isEdit ? 'Employee profile updated.' : 'Employee created.'));
        onSaved();
      } else {
        notify(_t("Error"), res.error || 'Could not save employee.');
      }
    } catch {
      notify(_t("Error"), _t("Network error saving employee."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <KeyboardModal visible={visible} onRequestClose={onClose}>
        <Card style={{ borderBottomLeftRadius: 0, borderBottomRightRadius: 0, maxHeight: '92%', paddingBottom: 24 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
            <Text style={{ fontSize: 16, fontWeight: '800', color: colors.text }}>
              {isEdit ? `Edit ${employee.first_name} ${employee.last_name}` : _t("Register New Employee")}
            </Text>
            <TouchableOpacity onPress={onClose}>
              <X size={20} color={colors.textMuted} />
            </TouchableOpacity>
          </View>

          <View style={{ flexDirection: 'row', gap: 6, marginBottom: 12 }}>
            {(
              [
                { id: 'basic', label: '1. Basic & Contact' },
                { id: 'job', label: '2. Job & Role' },
                { id: 'bank', label: '3. Bank & PAN' },
              ] as const
            ).map((tab) => (
              <Button
                key={tab.id}
                title={tab.label}
                variant={section === tab.id ? 'primary' : 'outline'}
                style={{ flex: 1, height: 32, paddingHorizontal: 4 }}
                onPress={() => setSection(tab.id)}
              />
            ))}
          </View>

          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 12, paddingBottom: 24 }}>
            {section === 'basic' ? (
              <>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <View style={{ flex: 1 }}>
                    <FieldInput
                      label={_t("First Name *")}
                      value={form.first_name}
                      onChangeText={(v) => setForm((p) => ({ ...p, first_name: v }))}
                      placeholder={_t("Rahul")}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <FieldInput
                      label={_t("Last Name *")}
                      value={form.last_name}
                      onChangeText={(v) => setForm((p) => ({ ...p, last_name: v }))}
                      placeholder={_t("Sharma")}
                    />
                  </View>
                </View>

                <FieldInput
                  label={_t("Work Email *")}
                  value={form.email}
                  onChangeText={(v) => setForm((p) => ({ ...p, email: v }))}
                  autoCapitalize="none"
                  keyboardType="email-address"
                  placeholder={_t("rahul@company.com")}
                />

                <FieldInput
                  label={_t("Phone Number *")}
                  value={form.phone}
                  onChangeText={(v) => setForm((p) => ({ ...p, phone: v }))}
                  keyboardType="phone-pad"
                  placeholder="+91 9876543210"
                />

                <View style={{ gap: 6 }}>
                  <Text style={{ fontSize: 11, fontWeight: '700', color: colors.textMuted, textTransform: 'uppercase' }}>
                    {_t("Gender")}
                  </Text>
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    {GENDER_OPTIONS.map((g) => (
                      <Button
                        key={g}
                        title={g}
                        variant={form.gender === g ? 'primary' : 'outline'}
                        style={{ flex: 1, height: 34 }}
                        onPress={() => setForm((p) => ({ ...p, gender: g }))}
                      />
                    ))}
                  </View>
                </View>

                <FieldInput
                  label={_t("Date of Birth (YYYY-MM-DD)")}
                  value={form.dob}
                  onChangeText={(v) => setForm((p) => ({ ...p, dob: v }))}
                  placeholder="1995-08-21"
                />

                <View style={{ gap: 6 }}>
                  <Text style={{ fontSize: 11, fontWeight: '700', color: colors.textMuted, textTransform: 'uppercase' }}>
                    {_t("Blood Group")}
                  </Text>
                  <ScrollView keyboardShouldPersistTaps="handled" horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                    {BLOOD_GROUPS.map((bg) => (
                      <Button
                        key={bg}
                        title={bg}
                        variant={form.blood_group === bg ? 'primary' : 'outline'}
                        style={{ height: 32, paddingHorizontal: 12 }}
                        onPress={() => setForm((p) => ({ ...p, blood_group: bg }))}
                      />
                    ))}
                  </ScrollView>
                </View>

                <FieldInput
                  label={_t("Residential Address")}
                  value={form.address}
                  onChangeText={(v) => setForm((p) => ({ ...p, address: v }))}
                  multiline
                  placeholder={_t("Street, city, state, pin...")}
                />
              </>
            ) : null}

            {section === 'job' ? (
              <>
                <View style={{ gap: 6 }}>
                  <Text style={{ fontSize: 11, fontWeight: '700', color: colors.textMuted, textTransform: 'uppercase' }}>
                    {_t("Department")}
                  </Text>
                  <ScrollView keyboardShouldPersistTaps="handled" horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                    <Button
                      title={_t("Unassigned")}
                      variant={form.department_id === '' ? 'primary' : 'outline'}
                      style={{ height: 32, paddingHorizontal: 10 }}
                      onPress={() => setForm((p) => ({ ...p, department_id: '', designation_id: '' }))}
                    />
                    {departments.map((d) => (
                      <Button
                        key={d.id}
                        title={d.name}
                        variant={form.department_id === String(d.id) ? 'primary' : 'outline'}
                        style={{ height: 32, paddingHorizontal: 10 }}
                        onPress={() => setForm((p) => ({ ...p, department_id: String(d.id), designation_id: '' }))}
                      />
                    ))}
                  </ScrollView>
                </View>

                <View style={{ gap: 6 }}>
                  <Text style={{ fontSize: 11, fontWeight: '700', color: colors.textMuted, textTransform: 'uppercase' }}>
                    {_t("Designation")}
                  </Text>
                  <ScrollView keyboardShouldPersistTaps="handled" horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                    <Button
                      title={_t("None")}
                      variant={form.designation_id === '' ? 'primary' : 'outline'}
                      style={{ height: 32, paddingHorizontal: 10 }}
                      onPress={() => setForm((p) => ({ ...p, designation_id: '' }))}
                    />
                    {filteredDesignations.map((des) => (
                      <Button
                        key={des.id}
                        title={des.name}
                        variant={form.designation_id === String(des.id) ? 'primary' : 'outline'}
                        style={{ height: 32, paddingHorizontal: 10 }}
                        onPress={() => setForm((p) => ({ ...p, designation_id: String(des.id) }))}
                      />
                    ))}
                  </ScrollView>
                </View>

                <View style={{ gap: 6 }}>
                  <Text style={{ fontSize: 11, fontWeight: '700', color: colors.textMuted, textTransform: 'uppercase' }}>
                    {_t("Reporting Manager")}
                  </Text>
                  <ScrollView keyboardShouldPersistTaps="handled" horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                    <Button
                      title={_t("None")}
                      variant={form.reporting_manager_id === '' ? 'primary' : 'outline'}
                      style={{ height: 32, paddingHorizontal: 10 }}
                      onPress={() => setForm((p) => ({ ...p, reporting_manager_id: '' }))}
                    />
                    {managers
                      .filter((m) => !employee?.id || String(m.id) !== String(employee.id))
                      .map((m) => (
                        <Button
                          key={m.id}
                          title={`${m.first_name} ${m.last_name}`}
                          variant={form.reporting_manager_id === String(m.id) ? 'primary' : 'outline'}
                          style={{ height: 32, paddingHorizontal: 10 }}
                          onPress={() => setForm((p) => ({ ...p, reporting_manager_id: String(m.id) }))}
                        />
                      ))}
                  </ScrollView>
                </View>

                <FieldInput
                  label={_t("Date of Joining (YYYY-MM-DD)")}
                  value={form.date_of_joining}
                  onChangeText={(v) => setForm((p) => ({ ...p, date_of_joining: v }))}
                  placeholder="2026-04-01"
                />

                <View style={{ gap: 6 }}>
                  <Text style={{ fontSize: 11, fontWeight: '700', color: colors.textMuted, textTransform: 'uppercase' }}>
                    {_t("Employment Type")}
                  </Text>
                  <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
                    {EMPLOYMENT_TYPES.map((et) => (
                      <Button
                        key={et}
                        title={et}
                        variant={form.employment_type === et ? 'primary' : 'outline'}
                        style={{ height: 32, paddingHorizontal: 10 }}
                        onPress={() => setForm((p) => ({ ...p, employment_type: et }))}
                      />
                    ))}
                  </View>
                </View>

                <View style={{ gap: 6 }}>
                  <Text style={{ fontSize: 11, fontWeight: '700', color: colors.textMuted, textTransform: 'uppercase' }}>
                    {_t("Employment Status")}
                  </Text>
                  <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
                    {EMPLOYEE_STATUSES.map((st) => (
                      <Button
                        key={st}
                        title={st}
                        variant={form.status === st ? 'primary' : 'outline'}
                        style={{ height: 32, paddingHorizontal: 10 }}
                        onPress={() => setForm((p) => ({ ...p, status: st }))}
                      />
                    ))}
                  </View>
                </View>
              </>
            ) : null}

            {section === 'bank' ? (
              <>
                <FieldInput
                  label={_t("Bank Name")}
                  value={form.bank_name}
                  onChangeText={(v) => setForm((p) => ({ ...p, bank_name: v }))}
                  placeholder={_t("HDFC Bank")}
                />
                <FieldInput
                  label={_t("Account Number")}
                  value={form.account_number}
                  onChangeText={(v) => setForm((p) => ({ ...p, account_number: v }))}
                  keyboardType="numeric"
                  placeholder="5010023948102"
                />
                <FieldInput
                  label={_t("IFSC Code")}
                  value={form.ifsc_code}
                  onChangeText={(v) => setForm((p) => ({ ...p, ifsc_code: v.toUpperCase() }))}
                  autoCapitalize="characters"
                  placeholder={_t("HDFC0000123")}
                />
                <FieldInput
                  label={_t("PAN Number")}
                  value={form.pan_number}
                  onChangeText={(v) => setForm((p) => ({ ...p, pan_number: v.toUpperCase() }))}
                  autoCapitalize="characters"
                  placeholder={_t("ABCDE1234F")}
                />
              </>
            ) : null}

            <View style={{ flexDirection: 'row', gap: 10, marginTop: 6 }}>
              <Button title={_t("Cancel")} variant="outline" onPress={onClose} style={{ flex: 1 }} />
              <Button
                title={isEdit ? _t("Save Profile") : _t("Create Employee")}
                icon={<Save size={15} color={colors.primaryText} />}
                onPress={handleSave}
                loading={saving}
                style={{ flex: 1 }}
              />
            </View>
          </ScrollView>
        </Card>
    </KeyboardModal>
  );
};
