import { useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { 
  Search, 
  MessageSquare, 
  Clock, 
  X, 
  IndianRupee, 
  TrendingUp, 
  CheckCircle2, 
  Award, 
  Lock, 
  Trash2, 
  PlusCircle,
  Receipt,
  DollarSign,
  AlertCircle,
  CreditCard,
  Zap,
  ArrowRight,
  Mail
} from 'lucide-react';
import { apiBaseUrl, crmFetch } from '../../../utils/env.js';
import { useCRM } from '../context/CRMContext';
import { cn } from '../../../utils/cn';
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  Button,
  Input,
  Select,
  Badge,
  Alert,
  AlertDescription
} from '../../../components/ui';
import { useI18n } from '../../../i18n/I18nContext';

const Sales = () => {
  const { t: _t } = useI18n();
  const { toast, confirm, currencySymbol, activeRole, activeAgent, tenantId } = useCRM();
  const [leads, setLeads] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  
  // Interaction drawer state
  const [selectedLogLead, setSelectedLogLead] = useState(null);
  const [activities, setActivities] = useState([]);
  const [isLogModalOpen, setIsLogModalOpen] = useState(false);
  const [logModalLead, setLogModalLead] = useState(null);
  const [logForm, setLogForm] = useState({
    type: 'Note',
    details: ''
  });
  const [savingLog, setSavingLog] = useState(false);
  const [sendLogEmail, setSendLogEmail] = useState(false);
  const [sendPaymentReceiptEmail, setSendPaymentReceiptEmail] = useState(true);
  const [sendDeliveryEmail, setSendDeliveryEmail] = useState(false);

  // Sales Finalization form states
  const [isFinalizeModalOpen, setIsFinalizeModalOpen] = useState(false);
  const [finalizeLead, setFinalizeLead] = useState(null);
  const [finalizeForm, setFinalizeForm] = useState({
    sales_status: 'Pending',
    payment_status: 'Unpaid',
    received_payment: 0,
    payment_method: '',
    transaction_reference: '',
    payment_date: '',
    finalization_remarks: ''
  });
  const [savingFinalize, setSavingFinalize] = useState(false);

  // Payments tracking states
  const [payments, setPayments] = useState([]);
  const [loadingPayments, setLoadingPayments] = useState(false);
  const [newPayment, setNewPayment] = useState({
    amount: '',
    payment_method: '',
    transaction_reference: '',
    payment_date: new Date().toISOString().split('T')[0],
    remarks: ''
  });
  const [paymentErrors, setPaymentErrors] = useState({});

  // Fetch leads from backend
  const fetchLeads = useCallback(() => {
    crmFetch(`${apiBaseUrl}/leads`)
      .then(res => res.json())
      .then(data => {
        if (data.success && data.data) {
          // Filter: show only leads with status 'Closed' or 'Won' (Converted Leads)
          let converted = data.data.filter(l => l.status === 'Closed' || l.status === 'Won');
          
          // Role Based Filtering:
          if (activeRole === 'Sales Associate') {
            converted = converted.filter(l => l.agent === activeAgent);
          }
          
          setLeads(converted);
        }
      })
      .catch((err) => {
        console.warn('API error fetching sales leads, using mock data:', err);
        // Fallback mock converted data
        const mockConverted = [
          { id: 4, name: 'David Miller', email: 'dmiller@millerco.com', contact_number: '+1 (555) 019-1111', status: 'Closed', source: 'Website', value: 15000.00, agent: 'Emily Davis', delegation_status: 'Accepted', remarks: 'Client finalized contract for 1 year.' },
          { id: 10, name: 'Greenfield Co', email: 'linda@greenfield.com', contact_number: '+1 (555) 019-2222', status: 'Closed', source: 'LinkedIn', value: 12000.00, agent: 'Emily Davis', delegation_status: 'Accepted', remarks: 'Agreed on custom enterprise plan.' },
          { id: 12, name: 'Alpha Tech', email: 'sales@alphatech.com', contact_number: '+1 (555) 019-9999', status: 'Won', source: 'Referral', value: 25000.00, agent: 'Alex Lee', delegation_status: 'Accepted', remarks: 'Converted from cold pipeline.' }
        ];
        
        let filteredMock = mockConverted;
        if (activeRole === 'Sales Associate') {
          filteredMock = mockConverted.filter(l => l.agent === activeAgent);
        }
        setLeads(filteredMock);
      });
  }, [activeRole, activeAgent]);

  useEffect(() => {
    fetchLeads();
    setSelectedLogLead(null); // Close log drawer on role/agent switch
  }, [fetchLeads]);

  // Fetch activities for selected log lead
  const fetchActivities = (leadId) => {
    crmFetch(`${apiBaseUrl}/activities?lead_id=${leadId}`)
      .then(res => res.json())
      .then(data => {
        if (data.success && data.data) {
          setActivities(data.data);
        }
      })
      .catch((err) => {
        console.warn('API error fetching activities:', err);
      });
  };

  const openLeadLog = (lead) => {
    setSelectedLogLead(lead);
    fetchActivities(lead.id);
  };

  const openLogModal = (lead) => {
    setLogModalLead(lead);
    setLogForm({
      type: 'Note',
      details: ''
    });
    setIsLogModalOpen(false);
    setIsLogModalOpen(true);
  };

  const handleLogModalSubmit = (e) => {
    e.preventDefault();
    if (!logForm.details || !logForm.details.trim()) {
      toast.warning(_t("Please enter details."));
      return;
    }
    
    setSavingLog(true);
    const logData = {
      lead_id: logModalLead.id,
      agent_name: activeRole === 'Sales Associate' ? activeAgent : 'Admin',
      activity_type: logForm.type,
      details: logForm.details
    };

    crmFetch(`${apiBaseUrl}/activities`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(logData)
    })
    .then(res => res.json())
    .then(data => {
      if (data.success) {
        toast.success(_t("Activity logged successfully."));

        // Optionally send email notification to customer
        if (sendLogEmail && logModalLead?.email) {
          crmFetch(`${apiBaseUrl}/send-lead-email`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              lead_id: logModalLead.id,
              template_key: 'lead_activity_update',
              activity_type: logForm.type,
              details: logForm.details,
              agent_name: activeRole === 'Sales Associate' ? activeAgent : 'Admin',
              currency_symbol: currencySymbol
            })
          })
            .then(r => r.json())
            .then(emailRes => {
              if (emailRes.success) {
                toast.success(`Update email delivered to ${logModalLead.email}!`);
              }
            })
            .catch(() => {});
        }

        setIsLogModalOpen(false);
        if (selectedLogLead && selectedLogLead.id === logModalLead.id) {
          fetchActivities(logModalLead.id);
        }
        fetchLeads();
      } else {
        toast.error(data.error || 'Failed to save activity.');
      }
    })
    .catch((err) => {
      console.error('API error saving activity:', err);
      toast.error(_t("Network error saving activity."));
    })
    .finally(() => {
      setSavingLog(false);
    });
  };



  const openFinalizeModal = (lead) => {
    setFinalizeLead(lead);
    setFinalizeForm({
      sales_status: lead.sales_status || 'Pending',
      payment_status: lead.payment_status || 'Unpaid',
      received_payment: lead.received_payment !== undefined && lead.received_payment !== null ? parseFloat(lead.received_payment) : 0,
      payment_method: lead.payment_method || '',
      transaction_reference: lead.transaction_reference || '',
      payment_date: lead.payment_date || new Date().toISOString().split('T')[0],
      finalization_remarks: lead.finalization_remarks || ''
    });
    setNewPayment({
      amount: '',
      payment_method: '',
      transaction_reference: '',
      payment_date: new Date().toISOString().split('T')[0],
      remarks: ''
    });
    setPaymentErrors({});
    setIsFinalizeModalOpen(true);
    fetchPayments(lead.id);
  };

  const fetchPayments = (leadId) => {
    setLoadingPayments(true);
    crmFetch(`${apiBaseUrl}/payments?lead_id=${leadId}`)
      .then(res => res.json())
      .then(data => {
        if (data.success && data.data) {
          setPayments(data.data);
        }
      })
      .catch((err) => {
        console.warn('Error fetching payments:', err);
      })
      .finally(() => {
        setLoadingPayments(false);
      });
  };

  const handleAddPayment = async (e) => {
    e.preventDefault();
    const errors = {};
    const amountVal = parseFloat(newPayment.amount);
    const dealValue = parseFloat(finalizeLead.value || 0);
    const currentPaid = payments.reduce((sum, p) => sum + parseFloat(p.amount), 0);
    const outstanding = dealValue - currentPaid;

    if (isNaN(amountVal) || amountVal <= 0) {
      errors.amount = 'Amount must be a positive number';
    } else if (amountVal > outstanding + 0.01) {
      errors.amount = `Amount cannot exceed outstanding balance of ${currencySymbol}${outstanding.toFixed(2)}`;
    }

    if (!newPayment.payment_method) {
      errors.payment_method = 'Payment method is required';
    }
    if (!newPayment.transaction_reference || !newPayment.transaction_reference.trim()) {
      errors.transaction_reference = 'Transaction reference is required';
    }
    if (!newPayment.payment_date) {
      errors.payment_date = 'Payment date is required';
    }

    if (Object.keys(errors).length > 0) {
      setPaymentErrors(errors);
      return;
    }

    // Capture Confirmation Step
    const confirmMessage = (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
        <p style={{ margin: 0, fontWeight: 500 }}>{_t("Please review and confirm the payment details to be captured:")}</p>
        <div style={{ background: 'var(--bg-hover)', border: '1px solid var(--border)', borderRadius: 'var(--radius-md)', padding: '12px', display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '13.5px', marginTop: '4px' }}>
          <div><span style={{ color: 'var(--text-muted)' }}>{_t("Amount:")}</span> <strong style={{ color: 'var(--accent-green)' }}>{currencySymbol}{amountVal.toLocaleString(undefined, { minimumFractionDigits: 2 })}</strong></div>
          <div><span style={{ color: 'var(--text-muted)' }}>{_t("Method:")}</span> <strong style={{ color: 'var(--text-white)' }}>{newPayment.payment_method}</strong></div>
          <div><span style={{ color: 'var(--text-muted)' }}>{_t("Reference/UTR:")}</span> <strong style={{ color: 'var(--text-white)' }}>{newPayment.transaction_reference}</strong></div>
          <div><span style={{ color: 'var(--text-muted)' }}>{_t("Date:")}</span> <strong style={{ color: 'var(--text-white)' }}>{newPayment.payment_date}</strong></div>
          {newPayment.remarks && <div><span style={{ color: 'var(--text-muted)' }}>{_t("Remarks:")}</span> <span style={{ fontStyle: 'italic', color: 'var(--text-secondary)' }}>"{newPayment.remarks}"</span></div>}
        </div>
      </div>
    );

    const isConfirmed = await confirm(confirmMessage, 'Capture Payment Installment');
    if (!isConfirmed) {
      return;
    }

    setSavingFinalize(true);

    const apiData = {
      lead_id: finalizeLead.id,
      amount: amountVal,
      payment_method: newPayment.payment_method,
      transaction_reference: newPayment.transaction_reference,
      payment_date: newPayment.payment_date,
      remarks: newPayment.remarks,
      agent_name: activeRole === 'Sales Associate' ? activeAgent : 'Admin',
      currency_symbol: currencySymbol
    };

    crmFetch(`${apiBaseUrl}/payments`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(apiData)
    })
      .then(res => res.json())
      .then(data => {
        if (data.success) {
          toast.success(_t("Payment recorded successfully."));
          
          // Optionally send official payment receipt email
          if (sendPaymentReceiptEmail && finalizeLead?.email) {
            crmFetch(`${apiBaseUrl}/send-lead-email`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                lead_id: finalizeLead.id,
                template_key: 'payment_receipt',
                amount: amountVal,
                payment_method: newPayment.payment_method,
                transaction_reference: newPayment.transaction_reference,
                payment_date: newPayment.payment_date,
                remarks: newPayment.remarks,
                agent_name: activeRole === 'Sales Associate' ? activeAgent : 'Admin',
                currency_symbol: currencySymbol
              })
            })
              .then(r => r.json())
              .then(mRes => {
                if (mRes.success) {
                  toast.success(`Payment receipt delivered to ${finalizeLead.email}!`);
                }
              })
              .catch(() => {});
          }

          setNewPayment({
            amount: '',
            payment_method: '',
            transaction_reference: '',
            payment_date: new Date().toISOString().split('T')[0],
            remarks: ''
          });
          setPaymentErrors({});

          fetchLeads();
          fetchPayments(finalizeLead.id);

          setFinalizeLead(prev => ({
            ...prev,
            received_payment: data.total_paid,
            payment_status: data.payment_status
          }));
        } else {
          toast.error(data.error || 'Failed to save payment.');
        }
      })
      .catch(err => {
        console.error('Error saving payment:', err);
        toast.error(_t("Network error saving payment."));
      })
      .finally(() => {
        setSavingFinalize(false);
      });
  };

  const handleDeletePayment = (paymentId) => {
    if (!window.confirm('Are you sure you want to delete this payment record? This will adjust the outstanding balance and payment status.')) {
      return;
    }

    setSavingFinalize(true);
    crmFetch(`${apiBaseUrl}/payments?id=${paymentId}&agent_name=${activeRole === 'Sales Associate' ? activeAgent : 'Admin'}`, {
      method: 'DELETE'
    })
      .then(res => res.json())
      .then(data => {
        if (data.success) {
          toast.success(_t("Payment deleted successfully."));
          fetchLeads();
          fetchPayments(finalizeLead.id);
          setFinalizeLead(prev => ({
            ...prev,
            received_payment: data.total_paid,
            payment_status: data.payment_status
          }));
        } else {
          toast.error(data.error || 'Failed to delete payment.');
        }
      })
      .catch(err => {
        console.error('Error deleting payment:', err);
        toast.error(_t("Network error deleting payment."));
      })
      .finally(() => {
        setSavingFinalize(false);
      });
  };

  const handleFinalizeSubmit = async (e) => {
    e.preventDefault();

    // Capture Confirmation Step
    const confirmMessage = (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
        <p style={{ margin: 0, fontWeight: 500 }}>{_t("Please review and confirm the deal execution details to be captured:")}</p>
        <div style={{ background: 'var(--bg-hover)', border: '1px solid var(--border)', borderRadius: 'var(--radius-md)', padding: '12px', display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '13.5px', marginTop: '4px' }}>
          <div><span style={{ color: 'var(--text-muted)' }}>{_t("Sales Status:")}</span> <strong style={{ color: 'var(--text-white)' }}>{finalizeForm.sales_status}</strong></div>
          {finalizeForm.finalization_remarks && <div><span style={{ color: 'var(--text-muted)' }}>{_t("Remarks & Delivery Notes:")}</span> <span style={{ fontStyle: 'italic', color: 'var(--text-secondary)' }}>"{finalizeForm.finalization_remarks}"</span></div>}
        </div>
      </div>
    );

    const isConfirmed = await confirm(confirmMessage, 'Capture Sales Status & Remarks');
    if (!isConfirmed) {
      return;
    }

    setSavingFinalize(true);
    
    const apiData = {
      id: finalizeLead.id,
      sales_status: finalizeForm.sales_status,
      finalization_remarks: finalizeForm.finalization_remarks || null
    };
    
    crmFetch(`${apiBaseUrl}/leads`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(apiData)
    })
    .then(res => res.json())
    .then(data => {
      if (data.success) {
        toast.success(_t("Sales status and remarks updated successfully."));

        // Optionally send delivery update email to customer
        if (sendDeliveryEmail && finalizeLead?.email) {
          crmFetch(`${apiBaseUrl}/send-lead-email`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              lead_id: finalizeLead.id,
              template_key: 'sales_fulfillment_update',
              sales_status: finalizeForm.sales_status,
              remarks: finalizeForm.finalization_remarks,
              agent_name: activeRole === 'Sales Associate' ? activeAgent : 'Admin',
              currency_symbol: currencySymbol
            })
          })
            .then(r => r.json())
            .then(mRes => {
              if (mRes.success) {
                toast.success(`Fulfillment update delivered to ${finalizeLead.email}!`);
              }
            })
            .catch(() => {});
        }

        setIsFinalizeModalOpen(false);
        fetchLeads();
      } else {
        toast.error(data.error || 'Failed to update finalization details.');
      }
    })
    .catch(err => {
      console.error('Error finalising sale:', err);
      toast.error(_t("Network error finalising sale."));
    })
    .finally(() => {
      setSavingFinalize(false);
    });
  };

  // Search filter logic
  const filteredSales = leads.filter(l => {
    const nameStr = l.name || '';
    const emailStr = l.email || '';
    const agentStr = l.agent || '';
    const sourceStr = l.source || '';
    
    return (
      nameStr.toLowerCase().includes(searchTerm.toLowerCase()) ||
      emailStr.toLowerCase().includes(searchTerm.toLowerCase()) ||
      agentStr.toLowerCase().includes(searchTerm.toLowerCase()) ||
      sourceStr.toLowerCase().includes(searchTerm.toLowerCase())
    );
  });

  // Calculate Metrics
  const totalRevenue = filteredSales.reduce((acc, curr) => acc + parseFloat(curr.value || 0), 0);
  const cashCollected = filteredSales.reduce((acc, curr) => acc + parseFloat(curr.received_payment || 0), 0);
  const outstandingBalance = totalRevenue - cashCollected;
  const salesDoneCount = filteredSales.filter(l => l.sales_status === 'Sales Done').length;

  return (
    <div className="animate-in sales-page-layout">
      
      {/* SALES MAIN PANEL */}
      <div style={{ flex: 1, minWidth: 0 }}>
        
        {/* METRICS DASHBOARD */}
        <div className="sales-stats-grid">
          
          {/* Total Sales Value */}
          <div className="chart-card" style={{ display: 'flex', alignItems: 'center', gap: '16px', padding: '20px' }}>
            <div style={{ background: 'rgba(16, 185, 129, 0.15)', color: 'var(--accent-green)', padding: '12px', borderRadius: 'var(--radius-md)' }}>
              <IndianRupee size={24} />
            </div>
            <div>
              <div style={{ color: 'var(--text-muted)', fontSize: '12.5px', fontWeight: 500 }}>{_t("Total Sales Revenue")}</div>
              <div style={{ color: 'var(--text-white)', fontSize: '20px', fontWeight: 700, marginTop: '2px' }}>
                {currencySymbol}{totalRevenue.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </div>
            </div>
          </div>

          {/* Cash Collected */}
          <div className="chart-card" style={{ display: 'flex', alignItems: 'center', gap: '16px', padding: '20px' }}>
            <div style={{ background: 'rgba(6, 182, 212, 0.15)', color: 'var(--accent-cyan)', padding: '12px', borderRadius: 'var(--radius-md)' }}>
              <TrendingUp size={24} />
            </div>
            <div>
              <div style={{ color: 'var(--text-muted)', fontSize: '12.5px', fontWeight: 500 }}>{_t("Payments Received")}</div>
              <div style={{ color: 'var(--text-white)', fontSize: '20px', fontWeight: 700, marginTop: '2px' }}>
                {currencySymbol}{cashCollected.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </div>
            </div>
          </div>

          {/* Outstanding Balance */}
          <div className="chart-card" style={{ display: 'flex', alignItems: 'center', gap: '16px', padding: '20px' }}>
            <div style={{ background: 'rgba(249, 115, 22, 0.15)', color: 'var(--accent-orange)', padding: '12px', borderRadius: 'var(--radius-md)' }}>
              <Clock size={24} />
            </div>
            <div>
              <div style={{ color: 'var(--text-muted)', fontSize: '12.5px', fontWeight: 500 }}>{_t("Outstanding Balance")}</div>
              <div style={{ color: 'var(--text-white)', fontSize: '20px', fontWeight: 700, marginTop: '2px' }}>
                {currencySymbol}{outstandingBalance.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </div>
            </div>
          </div>

          {/* Completed Sales */}
          <div className="chart-card" style={{ display: 'flex', alignItems: 'center', gap: '16px', padding: '20px' }}>
            <div style={{ background: 'rgba(139, 92, 246, 0.15)', color: 'var(--accent-purple)', padding: '12px', borderRadius: 'var(--radius-md)' }}>
              <Award size={24} />
            </div>
            <div>
              <div style={{ color: 'var(--text-muted)', fontSize: '12.5px', fontWeight: 500 }}>{_t("Completed Sales")}</div>
              <div style={{ color: 'var(--text-white)', fontSize: '20px', fontWeight: 700, marginTop: '2px' }}>
                {salesDoneCount} {salesDoneCount === 1 ? _t("Deal") : _t("Deals")}
              </div>
              <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '2px' }}>{filteredSales.length} {_t("total conversions")}</div>
            </div>
          </div>

        </div>

        {/* SEARCH BAR */}
        <div className="leads-page-header" style={{ marginBottom: '20px' }}>
          <div className="leads-toolbar">
            <div className="leads-search">
              <Search size={16} />
              <input
                type="text"
                placeholder={_t("Search sales by client, source, or agent...")}
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
          </div>
        </div>

        {/* SALES TABLE */}
        <div className="leads-table-card">
          <h2>{_t("Converted Sales Records (")}{filteredSales.length})</h2>
          <div style={{ overflowX: 'auto' }}>
            <table className="leads-table">
              <thead>
                <tr>
                  <th style={{ width: '48px', textAlign: 'center' }}>#</th>
                  <th>{_t("Client Name")}</th>
                  <th>{_t("Contact Info")}</th>
                  <th>{_t("Source")}</th>
                  <th>{_t("Deal Value")}</th>
                  <th>{_t("Payment Status")}</th>
                  <th>{_t("Collected")}</th>
                  {activeRole !== 'Sales Associate' && <th>{_t("Assigned Agent")}</th>}
                  <th>{_t("Sales Status")}</th>
                  <th>{_t("Remarks / Delivery Notes")}</th>
                  <th>{_t("Actions")}</th>
                </tr>
              </thead>
              <tbody>
                {filteredSales.length > 0 ? (
                  filteredSales.map((lead, idx) => (
                    <tr 
                      key={lead.id} 
                      onClick={() => openLeadLog(lead)} 
                      style={{ 
                        cursor: 'pointer',
                        background: lead.sales_status === 'Sales Done'
                          ? 'rgba(16, 185, 129, 0.05)'
                          : lead.sales_status === 'Not Done'
                          ? 'rgba(239, 68, 68, 0.05)'
                          : 'rgba(249, 115, 22, 0.05)'
                      }}
                    >
                      <td style={{ textAlign: 'center', color: 'var(--text-muted)', fontSize: '12px', fontFamily: 'monospace' }}>
                        {idx + 1}
                      </td>
                      <td>
                        <span style={{ color: 'var(--text-primary)', fontWeight: 600, fontSize: '13.5px' }}>{lead.name}</span>
                      </td>
                      <td>
                        <div style={{ display: 'flex', flexDirection: 'column' }}>
                          {lead.email && <span style={{ color: 'var(--text-primary)', fontSize: '12.5px' }}>{lead.email}</span>}
                          {lead.contact_number && <span style={{ color: 'var(--text-muted)', fontSize: '11.5px' }}>{lead.contact_number}</span>}
                          {!lead.email && !lead.contact_number && <span style={{ color: 'var(--text-muted)', fontSize: '11px', fontStyle: 'italic' }}>{_t("No contact")}</span>}
                        </div>
                      </td>
                      <td>{lead.source}</td>
                      <td style={{ color: 'var(--text-primary)', fontWeight: 600 }}>
                        {currencySymbol}{parseFloat(lead.value || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </td>
                      <td>
                        <span className={`status-badge ${
                          lead.payment_status === 'Fully Paid' 
                            ? 'status-won' 
                            : lead.payment_status === 'Partially Paid' 
                            ? 'status-contacted'
                            : 'status-lost'
                        }`} style={{ padding: '3px 8px', borderRadius: '4px', fontSize: '11px', fontWeight: 600 }}>
                          {lead.payment_status || 'Unpaid'}
                        </span>
                      </td>
                      <td style={{ color: 'var(--accent-green)', fontWeight: 600 }}>
                        {currencySymbol}{parseFloat(lead.received_payment || 0).toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
                        <span style={{ color: 'var(--text-muted)', fontWeight: 400, fontSize: '11px' }}> / {currencySymbol}{parseFloat(lead.value || 0).toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 })}</span>
                      </td>
                      {activeRole !== 'Sales Associate' && (
                        <td style={{ fontWeight: 500, color: 'var(--text-secondary)' }}>
                          {lead.agent || 'Unassigned'}
                        </td>
                      )}
                      <td>
                        <span className={`status-badge ${
                          lead.sales_status === 'Sales Done' 
                            ? 'status-won' 
                            : lead.sales_status === 'Not Done' 
                            ? 'status-lost' 
                            : 'status-contacted'
                        }`} style={{ padding: '3px 8px', borderRadius: '4px', fontSize: '11px', fontWeight: 600 }}>
                          {lead.sales_status || 'Pending'}
                        </span>
                      </td>
                      <td>
                        <div 
                          style={{ 
                            maxWidth: '180px', 
                            overflow: 'hidden', 
                            textOverflow: 'ellipsis', 
                            whiteSpace: 'nowrap',
                            color: lead.finalization_remarks ? 'var(--text-secondary)' : 'var(--text-muted)',
                            fontStyle: lead.finalization_remarks ? 'normal' : 'italic',
                            fontSize: '12px'
                          }}
                          title={lead.finalization_remarks || lead.remarks || ''}
                        >
                          {lead.finalization_remarks || lead.remarks || 'No remarks'}
                        </div>
                      </td>
                      <td>
                        <div className="action-buttons-cell" onClick={(e) => e.stopPropagation()} style={{ display: 'flex', gap: '8px' }}>
                          <button 
                            className="delegate-link"
                            onClick={() => openLeadLog(lead)}
                            style={{ display: 'flex', alignItems: 'center', gap: '4px', color: 'var(--accent-cyan)' }}
                          >
                            <MessageSquare size={13} /> {_t("Logs")}
                          </button>
                          <button 
                            className="delegate-link"
                            onClick={() => openLogModal(lead)}
                            style={{ display: 'flex', alignItems: 'center', gap: '4px', color: 'var(--accent-orange)' }}
                          >
                            <PlusCircle size={13} /> {_t("Log Action")}
                          </button>
                          <button 
                            className="delegate-link"
                            disabled={lead.sales_status === 'Sales Done' && activeRole === 'Sales Associate'}
                            onClick={() => openFinalizeModal(lead)}
                            style={{ 
                              display: 'flex', 
                              alignItems: 'center', 
                              gap: '4px', 
                              color: (lead.sales_status === 'Sales Done' && activeRole === 'Sales Associate') ? 'var(--text-muted)' : 'var(--accent-green)',
                              cursor: (lead.sales_status === 'Sales Done' && activeRole === 'Sales Associate') ? 'not-allowed' : 'pointer',
                              opacity: (lead.sales_status === 'Sales Done' && activeRole === 'Sales Associate') ? 0.6 : 1
                            }}
                          >
                            <Award size={13} /> {lead.sales_status === 'Sales Done' && activeRole === 'Sales Associate' ? 'Locked' : 'Finalize'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={activeRole === 'Sales Associate' ? '9' : '10'} style={{ textAlign: 'center', padding: '32px', color: 'var(--text-muted)' }}>
                      {_t("No converted sales found.")}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

      </div>

      {/* LEAD DETAILS & INTERACTION DRAWER */}
      {selectedLogLead && createPortal(
        <div 
          className="modal-overlay" 
          onClick={() => setSelectedLogLead(null)}
          style={{
            justifyContent: 'flex-end',
            alignItems: 'stretch',
            padding: 0,
            zIndex: 1001
          }}
        >
          <div 
            className="chart-card sales-drawer" 
            onClick={(e) => e.stopPropagation()}
            style={{ 
              width: '100%',
              maxWidth: '560px', 
              height: '100vh',
              boxSizing: 'border-box',
              background: 'var(--bg-card)',
              display: 'flex', 
              flexDirection: 'column', 
              animation: 'slideInRight 0.25s cubic-bezier(0.16, 1, 0.3, 1)',
              borderLeft: '1px solid var(--border-light)',
              borderRadius: 0,
              boxShadow: '-8px 0 32px rgba(0, 0, 0, 0.5)',
              padding: '24px',
              maxHeight: '100vh',
              overflow: 'hidden',
              position: 'relative'
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border)', paddingBottom: '14px', marginBottom: '16px' }}>
              <div>
                <h3 style={{ margin: 0, fontSize: '15px', color: 'var(--text-primary)', fontWeight: 600 }}>
                  {_t("Sale Log:")} {selectedLogLead.name}
                </h3>
                {selectedLogLead.email && <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '2px' }}>{selectedLogLead.email}</div>}
                {selectedLogLead.contact_number && <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>{selectedLogLead.contact_number}</div>}
              </div>
              <button 
                className="modal-close-btn" 
                onClick={() => setSelectedLogLead(null)}
                style={{ padding: '2px', borderRadius: '4px' }}
              >
                <X size={16} />
              </button>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', background: 'var(--bg-hover)', padding: '12px', borderRadius: 'var(--radius-md)', marginBottom: '16px', fontSize: '12px' }}>
              <div>
                <span style={{ color: 'var(--text-muted)' }}>{_t("Revenue Value:")} </span>
                <strong style={{ color: 'var(--accent-green)', fontSize: '13px' }}>{currencySymbol}{parseFloat(selectedLogLead.value || 0).toLocaleString()}</strong>
              </div>
              <div>
                <span style={{ color: 'var(--text-muted)' }}>{_t("Lead Status:")} </span>
                <span className="status-badge status-won" style={{ padding: '1px 8px', fontSize: '10px', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                  <CheckCircle2 size={10} /> {_t("Converted")}
                </span>
              </div>
              
              <div style={{ gridColumn: 'span 2', borderTop: '1px solid var(--border)', paddingTop: '10px', marginTop: '4px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                  <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{_t("Sales & Payment Details")}</span>
                  {(!(selectedLogLead.sales_status === 'Sales Done' && activeRole === 'Sales Associate')) ? (
                    <button 
                      type="button" 
                      onClick={() => openFinalizeModal(selectedLogLead)}
                      className="delegate-link"
                      style={{ fontSize: '11px', color: 'var(--accent-cyan)' }}
                    >
                      {_t("Edit Details")}
                    </button>
                  ) : (
                    <span style={{ fontSize: '10px', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '4px' }}>
                      <Lock size={10} /> {_t("Locked")}
                    </span>
                  )}
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px', fontSize: '11.5px', color: 'var(--text-secondary)' }}>
                  <div>
                    <span style={{ color: 'var(--text-muted)' }}>{_t("Sales Status:")} </span>
                    <span className={`status-badge ${
                      selectedLogLead.sales_status === 'Sales Done' 
                        ? 'status-won' 
                        : selectedLogLead.sales_status === 'Not Done' 
                        ? 'status-lost' 
                        : 'status-contacted'
                    }`} style={{ padding: '1px 6px', fontSize: '10px', fontWeight: 600 }}>
                      {selectedLogLead.sales_status || 'Pending'}
                    </span>
                  </div>
                  <div>
                    <span style={{ color: 'var(--text-muted)' }}>{_t("Payment:")} </span>
                    <span className={`status-badge ${
                      selectedLogLead.payment_status === 'Fully Paid' 
                        ? 'status-won' 
                        : selectedLogLead.payment_status === 'Partially Paid' 
                        ? 'status-contacted' 
                        : 'status-lost'
                    }`} style={{ padding: '1px 6px', fontSize: '10px', fontWeight: 600 }}>
                      {selectedLogLead.payment_status || 'Unpaid'}
                    </span>
                  </div>
                  <div style={{ gridColumn: 'span 2' }}>
                    <span style={{ color: 'var(--text-muted)' }}>{_t("Collected:")} </span>
                    <strong style={{ color: 'var(--accent-green)' }}>{currencySymbol}{parseFloat(selectedLogLead.received_payment || 0).toLocaleString()}</strong>
                    <span style={{ color: 'var(--text-muted)' }}> / {currencySymbol}{parseFloat(selectedLogLead.value || 0).toLocaleString()}</span>
                  </div>
                  {selectedLogLead.payment_status && selectedLogLead.payment_status !== 'Unpaid' && (
                    <>
                      <div>
                        <span style={{ color: 'var(--text-muted)' }}>{_t("Method:")} </span>
                        {selectedLogLead.payment_method || 'N/A'}
                      </div>
                      <div>
                        <span style={{ color: 'var(--text-muted)' }}>{_t("Ref:")} </span>
                        {selectedLogLead.transaction_reference || 'N/A'}
                      </div>
                      {selectedLogLead.payment_date && (
                        <div style={{ gridColumn: 'span 2' }}>
                          <span style={{ color: 'var(--text-muted)' }}>{_t("Paid Date:")} </span>
                          {selectedLogLead.payment_date}
                        </div>
                      )}
                    </>
                  )}
                  {selectedLogLead.finalization_remarks && (
                    <div style={{ gridColumn: 'span 2', fontStyle: 'italic', color: 'var(--text-muted)', marginTop: '4px', borderTop: '1px dashed var(--border)', paddingTop: '4px' }}>
                      {_t("Remarks:")} {selectedLogLead.finalization_remarks}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* LOG ACTION BUTTON */}
            <div style={{ borderBottom: '1px solid var(--border)', paddingBottom: '16px', marginBottom: '16px' }}>
              <button 
                type="button" 
                onClick={() => openLogModal(selectedLogLead)}
                className="modal-btn primary"
                style={{ width: '100%', padding: '8px', fontSize: '13px', justifyContent: 'center', display: 'flex', alignItems: 'center', gap: '6px' }}
              >
                <PlusCircle size={15} /> {_t("Log Action or Remark")}
              </button>
            </div>

            {/* ACTIVITY HISTORY FEED */}
            <div style={{ flex: 1, overflowY: 'auto', paddingBottom: '32px' }}>
              <h4 style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '12px' }}>{_t("Interaction History")}</h4>
              {activities.length > 0 ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  {activities.map((act) => (
                    <div 
                      key={act.id} 
                      style={{ 
                        padding: '10px', 
                        background: 'var(--bg-hover)', 
                        borderRadius: 'var(--radius-md)', 
                        border: '1px solid var(--border)',
                        fontSize: '12px' 
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
                        <span style={{ 
                          fontWeight: 600, 
                          color: act.activity_type === 'Call' ? 'var(--accent-blue)' : act.activity_type === 'Email' ? 'var(--accent-orange)' : act.activity_type === 'Meeting' ? 'var(--accent-purple)' : 'var(--accent-green)'
                        }}>
                          {act.activity_type}
                        </span>
                        <span style={{ color: 'var(--text-muted)', fontSize: '10px', display: 'flex', alignItems: 'center', gap: '3px' }}>
                          <Clock size={10} /> {act.logged_at}
                        </span>
                      </div>
                      <span style={{ fontSize: '10.5px', color: 'var(--text-muted)', display: 'block', marginBottom: '4px' }}>{_t("Logged by:")} {act.agent_name}</span>
                      <p style={{ color: 'var(--text-secondary)', margin: 0, lineBreak: 'anywhere' }}>{act.details}</p>
                    </div>
                  ))}
                </div>
              ) : (
                <div style={{ textAlign: 'center', padding: '16px 0', color: 'var(--text-muted)', fontSize: '11px' }}>
                  {_t("No interactions logged for this sale.")}
                </div>
              )}
            </div>
          </div>
        </div>,
        document.body
      )}

      {isLogModalOpen && logModalLead && createPortal(
        <div 
          className="modal-overlay" 
          style={{ zIndex: 2000 }}
          onClick={() => setIsLogModalOpen(false)}
        >
          <div 
            className="modal-container" 
            onClick={(e) => e.stopPropagation()} 
            style={{ 
              width: '460px', 
              maxWidth: '95%',
              background: '#ffffff',
              border: '1px solid #e4e4e7',
              borderRadius: '16px',
              boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
              zIndex: 2001,
              overflow: 'hidden'
            }}
          >
            <div className="modal-header" style={{ padding: '16px 20px', borderBottom: '1px solid #f4f4f5', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div>
                <h3 style={{ margin: 0, fontSize: '15px', fontWeight: 700, color: '#09090b', letterSpacing: '-0.01em' }}>
                  {_t("Log Action or Remark")}
                </h3>
                <span style={{ fontSize: '11.5px', color: '#71717a', marginTop: '2px', display: 'block', fontWeight: 500 }}>
                  {_t("Client:")} {logModalLead.name} {logModalLead.email ? `• ${logModalLead.email}` : ''}
                </span>
              </div>
              <button 
                type="button"
                className="modal-close-btn" 
                onClick={() => setIsLogModalOpen(false)}
                style={{ 
                  color: '#a1a1aa', 
                  padding: '4px', 
                  borderRadius: '8px', 
                  border: 'none', 
                  background: 'transparent',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}
              >
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleLogModalSubmit}>
              <div className="modal-body" style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label" style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#3f3f46', marginBottom: '6px' }}>
                    {_t("Activity Type")}
                  </label>
                  <select
                    className="form-control"
                    value={logForm.type}
                    onChange={(e) => setLogForm({ ...logForm, type: e.target.value })}
                    style={{ 
                      width: '100%', 
                      height: '38px', 
                      background: '#ffffff', 
                      border: '1px solid #e4e4e7', 
                      borderRadius: '8px', 
                      color: '#09090b', 
                      padding: '0 10px',
                      fontSize: '13px',
                      fontWeight: 500,
                      cursor: 'pointer'
                    }}
                  >
                    <option value="Note">{_t("📝 Note / Observation")}</option>
                    <option value="Call">{_t("📞 Phone Call")}</option>
                    <option value="Email">{_t("✉️ Email Follow-up")}</option>
                    <option value="Meeting">{_t("🤝 Meeting / Demo")}</option>
                  </select>
                </div>
                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label" style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: '#3f3f46', marginBottom: '6px' }}>
                    {_t("Details / Remark")} <span style={{ color: '#ef4444' }}>*</span>
                  </label>
                  <textarea
                    rows="4"
                    required
                    placeholder={_t("Enter details of action, conversation summary, or remark...")}
                    className="form-control"
                    value={logForm.details}
                    onChange={(e) => setLogForm({ ...logForm, details: e.target.value })}
                    style={{ 
                      width: '100%', 
                      background: '#ffffff', 
                      border: '1px solid #e4e4e7', 
                      borderRadius: '8px', 
                      color: '#09090b', 
                      padding: '10px 12px', 
                      fontSize: '13px', 
                      resize: 'vertical',
                      boxSizing: 'border-box'
                    }}
                  />
                </div>

                {/* Optional Customer Notification Checkbox */}
                {logModalLead?.email && (
                  <div style={{ padding: '10px 14px', background: '#eff6ff', borderRadius: '8px', border: '1px solid #bfdbfe', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer', fontSize: '12px', color: '#1e293b' }}>
                      <input
                        type="checkbox"
                        checked={sendLogEmail}
                        onChange={(e) => setSendLogEmail(e.target.checked)}
                        style={{ cursor: 'pointer' }}
                      />
                      <div>
                        <span style={{ fontWeight: 600, display: 'block' }}>{_t("Send update email to customer")}</span>
                        <span style={{ fontSize: '11px', color: '#64748b' }}>{_t("Recipient:")} {logModalLead.email}</span>
                      </div>
                    </label>
                  </div>
                )}
              </div>
              <div className="modal-footer" style={{ borderTop: '1px solid #f4f4f5', padding: '12px 20px', display: 'flex', justifyContent: 'flex-end', gap: '8px', background: '#fafafa' }}>
                <button 
                  type="button" 
                  className="modal-btn secondary" 
                  onClick={() => setIsLogModalOpen(false)}
                  style={{
                    padding: '8px 14px',
                    fontSize: '12px',
                    fontWeight: 600,
                    borderRadius: '8px',
                    border: '1px solid #e4e4e7',
                    background: '#ffffff',
                    color: '#3f3f46',
                    cursor: 'pointer'
                  }}
                >
                  {_t("Cancel")}
                </button>
                <button 
                  type="submit" 
                  disabled={savingLog} 
                  className="modal-btn primary"
                  style={{
                    padding: '8px 16px',
                    fontSize: '12px',
                    fontWeight: 600,
                    borderRadius: '8px',
                    border: 'none',
                    background: '#09090b',
                    color: '#fafafa',
                    cursor: 'pointer',
                    boxShadow: '0 1px 2px 0 rgba(0, 0, 0, 0.05)'
                  }}
                >
                  {savingLog ? _t("Saving...") : _t("Add Log Entry")}
                </button>
              </div>
            </form>
          </div>
        </div>
      , document.body)}


      {isFinalizeModalOpen && createPortal(
        <div 
          className="fixed inset-0 z-[2000] flex items-center justify-center p-3 sm:p-5 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200"
          onClick={() => setIsFinalizeModalOpen(false)}
        >
          <div 
            className="relative w-full max-w-4xl bg-white dark:bg-neutral-950 rounded-2xl shadow-2xl border border-neutral-200/80 dark:border-neutral-800 flex flex-col max-h-[92vh] overflow-hidden text-neutral-900 dark:text-neutral-100"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-neutral-200/80 dark:border-neutral-800 bg-neutral-50/60 dark:bg-neutral-900/40">
              <div className="flex items-center gap-3">
                <div className="h-9 w-9 rounded-xl bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900 flex items-center justify-center shadow-sm">
                  <Receipt className="h-4.5 w-4.5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-base font-semibold tracking-tight text-neutral-900 dark:text-neutral-100">
                      {_t("Finalize Sale & Payments")}
                    </h2>
                    <span className="text-xs px-2 py-0.5 rounded-md font-medium bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300 border border-neutral-200/70 dark:border-neutral-700">
                      {finalizeLead?.name}
                    </span>
                  </div>
                  <p className="text-xs text-neutral-500 mt-0.5">
                    {_t("Manage client fulfillment status, recorded receipts, and outstanding collections")}
                  </p>
                </div>
              </div>
              <button 
                type="button"
                onClick={() => setIsFinalizeModalOpen(false)}
                className="h-8 w-8 rounded-lg border border-neutral-200/80 dark:border-neutral-800 flex items-center justify-center text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            
            {/* Modal Scrollable Body */}
            <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
              
              {/* Top Financial Metric Cards */}
              {finalizeLead && (() => {
                const dealValue = parseFloat(finalizeLead.value || 0);
                const collected = parseFloat(finalizeLead.received_payment || 0);
                const outstanding = dealValue - collected;
                const percentPaid = dealValue > 0 ? Math.min(100, Math.max(0, (collected / dealValue) * 100)) : 0;
                
                return (
                  <div className="rounded-xl border border-neutral-200/80 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-900/30 p-4 space-y-3.5">
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
                      <div className="bg-white dark:bg-neutral-900 p-3 rounded-lg border border-neutral-200/70 dark:border-neutral-800 shadow-xs">
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-neutral-400 block mb-1">{_t("Total Deal Value")}</span>
                        <div className="text-base font-bold text-neutral-900 dark:text-neutral-100">
                          {currencySymbol}{dealValue.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                        </div>
                      </div>

                      <div className="bg-white dark:bg-neutral-900 p-3 rounded-lg border border-neutral-200/70 dark:border-neutral-800 shadow-xs">
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-neutral-400 block mb-1">{_t("Total Paid So Far")}</span>
                        <div className="text-base font-bold text-emerald-600 dark:text-emerald-400">
                          {currencySymbol}{collected.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                        </div>
                      </div>

                      <div className="bg-white dark:bg-neutral-900 p-3 rounded-lg border border-neutral-200/70 dark:border-neutral-800 shadow-xs">
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-neutral-400 block mb-1">{_t("Outstanding Balance")}</span>
                        <div className={`text-base font-bold ${outstanding > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-neutral-400'}`}>
                          {currencySymbol}{Math.max(0, outstanding).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                        </div>
                      </div>

                      <div className="bg-white dark:bg-neutral-900 p-3 rounded-lg border border-neutral-200/70 dark:border-neutral-800 shadow-xs">
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-neutral-400 block mb-1">{_t("Payment Status")}</span>
                        <div>
                          <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold ${
                            finalizeForm.payment_status === 'Paid' 
                              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                              : finalizeForm.payment_status === 'Partial'
                                ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                                : 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300'
                          }`}>
                            {finalizeForm.payment_status}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Progress Bar */}
                    <div className="space-y-1.5 pt-1">
                      <div className="flex justify-between items-center text-xs font-medium text-neutral-500">
                        <span>{_t("Collection Progress")}</span>
                        <span className="font-semibold text-neutral-800 dark:text-neutral-200">{percentPaid.toFixed(1)}{_t("% Collected")}</span>
                      </div>
                      <div className="w-full bg-neutral-200/80 dark:bg-neutral-800 rounded-full h-2 overflow-hidden">
                        <div 
                          className="bg-emerald-600 dark:bg-emerald-500 h-2 rounded-full transition-all duration-300"
                          style={{ width: `${percentPaid}%` }}
                        />
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* 2-Column Content Grid */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                
                {/* Left Column: Deal Execution & Status */}
                <div className="lg:col-span-5 space-y-4">
                  <div className="bg-white dark:bg-neutral-900 rounded-xl border border-neutral-200/80 dark:border-neutral-800 p-4 space-y-4 shadow-xs">
                    <div>
                      <h3 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
                        {_t("Deal Execution & Status")}
                      </h3>
                      <p className="text-xs text-neutral-500 mt-0.5">
                        {_t("Set delivery milestone and service delivery notes")}
                      </p>
                    </div>

                    <form onSubmit={handleFinalizeSubmit} className="space-y-3.5">
                      <div className="space-y-1.5">
                        <label className="text-xs font-semibold text-neutral-700 dark:text-neutral-300 block">
                          {_t("Sales Status")} <span className="text-rose-500">*</span>
                        </label>
                        <select
                          className="w-full h-9 px-3 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 text-xs text-neutral-900 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-neutral-900/10 dark:focus:ring-neutral-100/10 transition-colors"
                          value={finalizeForm.sales_status}
                          onChange={(e) => setFinalizeForm(prev => ({ ...prev, sales_status: e.target.value }))}
                        >
                          <option value="Pending">{_t("Pending")}</option>
                          <option value="In Progress">{_t("In Progress")}</option>
                          <option value="Delivered">{_t("Delivered")}</option>
                          <option value="Cancelled">{_t("Cancelled")}</option>
                        </select>
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-xs font-semibold text-neutral-700 dark:text-neutral-300 block">
                          {_t("Remarks & Delivery Notes")}
                        </label>
                        <textarea
                          rows={4}
                          placeholder={_t("Enter delivery notes, SLA parameters, or closing remarks...")}
                          className="w-full p-3 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 text-xs text-neutral-900 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-neutral-900/10 dark:focus:ring-neutral-100/10 transition-colors resize-none placeholder:text-neutral-400"
                          value={finalizeForm.finalization_remarks}
                          onChange={(e) => setFinalizeForm(prev => ({ ...prev, finalization_remarks: e.target.value }))}
                        />
                      </div>

                      {finalizeLead?.email && (
                        <div className="p-2.5 bg-blue-50/70 dark:bg-blue-950/30 rounded-lg border border-blue-200/80 dark:border-blue-900/60 flex items-center justify-between">
                          <label className="flex items-center gap-2 cursor-pointer text-xs text-neutral-800 dark:text-neutral-200">
                            <input
                              type="checkbox"
                              checked={sendDeliveryEmail}
                              onChange={(e) => setSendDeliveryEmail(e.target.checked)}
                              className="rounded border-neutral-300 text-blue-600 focus:ring-0 h-3.5 w-3.5"
                            />
                            <div>
                              <span className="font-semibold block text-[11px] text-neutral-900 dark:text-neutral-100">{_t("Send delivery update to client")}</span>
                              <span className="text-[10px] text-neutral-500">{_t("To:")} {finalizeLead.email}</span>
                            </div>
                          </label>
                          <Mail className="h-3.5 w-3.5 text-blue-500 shrink-0" />
                        </div>
                      )}

                      <Button 
                        type="submit" 
                        disabled={savingFinalize}
                        className="w-full h-9 bg-neutral-900 hover:bg-neutral-800 text-white dark:bg-neutral-100 dark:text-neutral-900 dark:hover:bg-neutral-200 text-xs font-medium rounded-lg transition-colors shadow-xs"
                      >
                        {savingFinalize ? _t("Saving...") : _t("Save Fulfillment Status")}
                      </Button>
                    </form>
                  </div>

                  <div className="p-3.5 rounded-xl border border-neutral-200/70 dark:border-neutral-800 bg-neutral-50/60 dark:bg-neutral-900/20 text-neutral-500 text-xs flex gap-2.5">
                    <AlertCircle className="h-4 w-4 text-neutral-400 shrink-0 mt-0.5" />
                    <div>
                      {_t("Payment status automatically updates to")} <span className="font-semibold text-neutral-700 dark:text-neutral-300">{_t("Paid")}</span> {_t("once total installments match the deal value.")}
                    </div>
                  </div>
                </div>

                {/* Right Column: Installments & Payments Log */}
                <div className="lg:col-span-7 space-y-4">
                  
                  {/* Payments Log Card */}
                  <div className="bg-white dark:bg-neutral-900 rounded-xl border border-neutral-200/80 dark:border-neutral-800 p-4 space-y-3 shadow-xs">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <CreditCard className="h-4 w-4 text-neutral-500" />
                        <h3 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
                          {_t("Payment Installments")}
                        </h3>
                      </div>
                      <span className="text-xs text-neutral-500 font-medium">
                        {payments.length} {payments.length === 1 ? _t("installment") : _t("installments")}
                      </span>
                    </div>

                    <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                      {payments.length === 0 ? (
                        <div className="text-center py-6 border border-dashed border-neutral-200 dark:border-neutral-800 rounded-lg">
                          <Receipt className="h-7 w-7 text-neutral-300 dark:text-neutral-700 mx-auto mb-1.5" />
                          <p className="text-xs text-neutral-500">{_t("No payment installments recorded yet.")}</p>
                        </div>
                      ) : (
                        payments.map((p) => (
                          <div 
                            key={p.id} 
                            className="flex items-center justify-between p-3 rounded-lg border border-neutral-200/80 dark:border-neutral-800 hover:border-neutral-300 dark:hover:border-neutral-700 bg-neutral-50/40 dark:bg-neutral-900/30 transition-colors"
                          >
                            <div className="space-y-0.5">
                              <div className="flex items-center gap-2">
                                <span className="text-xs font-semibold text-neutral-800 dark:text-neutral-200">
                                  {p.payment_method}
                                </span>
                                <span className="text-[11px] text-neutral-400">
                                  • {new Date(p.payment_date).toLocaleDateString()}
                                </span>
                              </div>
                              <div className="text-[11px] text-neutral-500 flex items-center gap-1.5">
                                <span className="font-mono text-neutral-600 dark:text-neutral-400 font-medium">{_t("Ref:")} {p.transaction_reference || 'N/A'}</span>
                                {p.remarks && <span>• {p.remarks}</span>}
                              </div>
                            </div>

                            <div className="flex items-center gap-3">
                              <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400">
                                +{currencySymbol}{parseFloat(p.amount).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                              </span>
                              <button 
                                type="button" 
                                onClick={() => handleDeletePayment(p.id)}
                                title={_t("Delete payment receipt")}
                                className="h-7 w-7 rounded-md flex items-center justify-center text-neutral-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>

                  {/* Add Installment Form Card */}
                  <div className="bg-white dark:bg-neutral-900 rounded-xl border border-neutral-200/80 dark:border-neutral-800 p-4 space-y-3.5 shadow-xs">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <PlusCircle className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                        <h3 className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
                          {_t("Record Installment Payment")}
                        </h3>
                      </div>
                      
                      {finalizeLead && (() => {
                        const dealValue = parseFloat(finalizeLead.value || 0);
                        const collected = parseFloat(finalizeLead.received_payment || 0);
                        const outstanding = dealValue - collected;
                        if (outstanding > 0) {
                          return (
                            <button
                              type="button"
                              onClick={() => setNewPayment(prev => ({ ...prev, amount: Math.max(0, outstanding).toFixed(2) }))}
                              className="text-[11px] font-semibold text-emerald-600 hover:text-emerald-700 dark:text-emerald-400 flex items-center gap-1 bg-emerald-50 dark:bg-emerald-950/40 px-2 py-0.5 rounded-md border border-emerald-200/80 dark:border-emerald-900/60 hover:bg-emerald-100 transition-colors"
                            >
                              <Zap className="h-3 w-3" /> {_t("Pay Full Due (")}{currencySymbol}{outstanding.toFixed(2)})
                            </button>
                          );
                        }
                        return null;
                      })()}
                    </div>

                    {finalizeLead && (parseFloat(finalizeLead.value || 0) - parseFloat(finalizeLead.received_payment || 0)) <= 0 ? (
                      <div className="p-3 rounded-lg border border-emerald-200 dark:border-emerald-800/60 bg-emerald-50/50 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-300 text-xs flex items-center gap-2">
                        <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                        <span>{_t("This deal has been fully collected. No further installments required.")}</span>
                      </div>
                    ) : (
                      <form onSubmit={handleAddPayment} className="space-y-3">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div className="space-y-1">
                            <label className="text-xs font-semibold text-neutral-700 dark:text-neutral-300 block">
                              {_t("Amount (")}{currencySymbol}) <span className="text-rose-500">*</span>
                            </label>
                            <input
                              type="number"
                              step="0.01"
                              min="0.01"
                              placeholder="e.g. 5000"
                              className="w-full h-9 px-3 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 text-xs text-neutral-900 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-neutral-900/10 dark:focus:ring-neutral-100/10 transition-colors"
                              value={newPayment.amount}
                              onChange={(e) => setNewPayment(prev => ({ ...prev, amount: e.target.value }))}
                            />
                            {paymentErrors.amount && (
                              <span className="text-[11px] text-rose-500 block">
                                {paymentErrors.amount}
                              </span>
                            )}
                          </div>

                          <div className="space-y-1">
                            <label className="text-xs font-semibold text-neutral-700 dark:text-neutral-300 block">
                              {_t("Payment Method")} <span className="text-rose-500">*</span>
                            </label>
                            <select
                              className="w-full h-9 px-3 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 text-xs text-neutral-900 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-neutral-900/10 dark:focus:ring-neutral-100/10 transition-colors"
                              value={newPayment.payment_method}
                              onChange={(e) => setNewPayment(prev => ({ ...prev, payment_method: e.target.value }))}
                            >
                              <option value="">{_t("Select Method")}</option>
                              <option value="Bank Transfer">{_t("Bank Transfer")}</option>
                              <option value="UPI / QR Code">{_t("UPI / QR Code")}</option>
                              <option value="Credit/Debit Card">{_t("Credit/Debit Card")}</option>
                              <option value="Cash">{_t("Cash")}</option>
                              <option value="Cheque">{_t("Cheque")}</option>
                              <option value="Other">{_t("Other")}</option>
                            </select>
                            {paymentErrors.payment_method && (
                              <span className="text-[11px] text-rose-500 block">
                                {paymentErrors.payment_method}
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div className="space-y-1">
                            <label className="text-xs font-semibold text-neutral-700 dark:text-neutral-300 block">
                              {_t("Payment Date")} <span className="text-rose-500">*</span>
                            </label>
                            <input
                              type="date"
                              className="w-full h-9 px-3 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 text-xs text-neutral-900 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-neutral-900/10 dark:focus:ring-neutral-100/10 transition-colors"
                              value={newPayment.payment_date}
                              onChange={(e) => setNewPayment(prev => ({ ...prev, payment_date: e.target.value }))}
                            />
                            {paymentErrors.payment_date && (
                              <span className="text-[11px] text-rose-500 block">
                                {paymentErrors.payment_date}
                              </span>
                            )}
                          </div>

                          <div className="space-y-1">
                            <label className="text-xs font-semibold text-neutral-700 dark:text-neutral-300 block">
                              {_t("Reference / UTR ID")} <span className="text-rose-500">*</span>
                            </label>
                            <input
                              type="text"
                              placeholder={_t("e.g. UTR123456")}
                              className="w-full h-9 px-3 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 text-xs text-neutral-900 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-neutral-900/10 dark:focus:ring-neutral-100/10 transition-colors"
                              value={newPayment.transaction_reference}
                              onChange={(e) => setNewPayment(prev => ({ ...prev, transaction_reference: e.target.value }))}
                            />
                            {paymentErrors.transaction_reference && (
                              <span className="text-[11px] text-rose-500 block">
                                {paymentErrors.transaction_reference}
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="space-y-1">
                          <label className="text-xs font-semibold text-neutral-700 dark:text-neutral-300 block">
                            {_t("Remarks")}
                          </label>
                          <input
                            type="text"
                            placeholder={_t("Installment notes e.g. 1st advance, final milestone")}
                            className="w-full h-9 px-3 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 text-xs text-neutral-900 dark:text-neutral-100 focus:outline-none focus:ring-2 focus:ring-neutral-900/10 dark:focus:ring-neutral-100/10 transition-colors"
                            value={newPayment.remarks}
                            onChange={(e) => setNewPayment(prev => ({ ...prev, remarks: e.target.value }))}
                          />
                        </div>

                        {finalizeLead?.email && (
                          <div className="p-2.5 bg-emerald-50/70 dark:bg-emerald-950/30 rounded-lg border border-emerald-200/80 dark:border-emerald-900/60 flex items-center justify-between">
                            <label className="flex items-center gap-2 cursor-pointer text-xs text-neutral-800 dark:text-neutral-200">
                              <input
                                type="checkbox"
                                checked={sendPaymentReceiptEmail}
                                onChange={(e) => setSendPaymentReceiptEmail(e.target.checked)}
                                className="rounded border-neutral-300 text-emerald-600 focus:ring-0 h-3.5 w-3.5"
                              />
                              <div>
                                <span className="font-semibold block text-[11px] text-neutral-900 dark:text-neutral-100">{_t("Send official receipt on email to client")}</span>
                                <span className="text-[10px] text-neutral-500">{_t("Recipient:")} {finalizeLead.email}</span>
                              </div>
                            </label>
                            <Mail className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                          </div>
                        )}

                        <Button 
                          type="submit" 
                          disabled={savingFinalize}
                          className="w-full h-9 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium rounded-lg flex items-center justify-center gap-1.5 transition-colors shadow-xs"
                        >
                          <PlusCircle className="h-4 w-4" /> {_t("Record Installment Payment")}
                        </Button>
                      </form>
                    )}
                  </div>
                </div>

              </div>

            </div>
            
            {/* Modal Footer */}
            <div className="flex items-center justify-end px-6 py-3 border-t border-neutral-200/80 dark:border-neutral-800 bg-neutral-50/60 dark:bg-neutral-900/40">
              <Button 
                type="button" 
                variant="outline"
                onClick={() => setIsFinalizeModalOpen(false)}
                className="h-8.5 px-4 text-xs font-medium border-neutral-200 dark:border-neutral-800 hover:bg-neutral-100 dark:hover:bg-neutral-800"
              >
                {_t("Close")}
              </Button>
            </div>
          </div>
        </div>,
        document.body
      )}

    </div>
  );
};

export default Sales;
