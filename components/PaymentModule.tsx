
import React, { useState, useMemo } from 'react';
import { Project, Payment } from '../types';
import { Card, Button, Input, DatePicker } from './UI';
import { CreditCard, Plus, Trash2, Calendar, DollarSign, Tag, Info, FileText, CheckCircle } from 'lucide-react';

const PaymentModule: React.FC<{ 
  project: Project; 
  onPaymentsChange: (payments: Payment[]) => void;
  onGenerateReceipt?: (paymentId: string) => void;
  role?: string;
}> = ({ project, onPaymentsChange, onGenerateReceipt, role }) => {
  const [newPayment, setNewPayment] = useState<Partial<Payment>>({
    amount: 0, 
    method: 'Virement Interac', 
    date: new Date().toISOString().split('T')[0],
    reference: '',
    category: 'Paiement intermédiaire'
  });

  const payments = project.payments || [];

  const removePayment = (id: string) => {
    onPaymentsChange(payments.filter(p => p.id !== id));
  };

  const totalPaid = useMemo(() => {
    return payments.reduce((sum, p) => sum + p.amount, 0);
  }, [payments]);

  const subTotal = project.tasks.reduce((acc, t) => acc + (t.sellingPrice * t.quantity), 0);
  const discountRate = project.discountPercentage || 0;
  const discountAmount = subTotal * (discountRate / 100);
  const totalAfterDiscount = subTotal - discountAmount;
  
  // Simple tax calculation for summary (assuming QC default if not specified)
  const tps = totalAfterDiscount * 0.05;
  const tvq = totalAfterDiscount * 0.09975;
  const totalProjectValue = totalAfterDiscount + tps + tvq;
  
  const balance = totalProjectValue - totalPaid;

  const handleCategoryChange = (cat: Payment['category']) => {
    let amount = newPayment.amount || 0;
    if (cat === 'Dépôt initial (30%)') {
      amount = totalProjectValue * 0.3;
    } else if (cat === 'Paiement de solde') {
      amount = balance;
    }
    setNewPayment({ ...newPayment, category: cat, amount: Math.max(0, amount) });
  };

  const addPayment = () => {
    if (!newPayment.amount || newPayment.amount <= 0) return;
    
    const payment: Payment = {
      id: Date.now().toString(),
      amount: Number(newPayment.amount),
      method: newPayment.method || 'Virement Interac',
      date: newPayment.date || new Date().toISOString().split('T')[0],
      reference: newPayment.reference || '',
      category: newPayment.category as any
    };
    
    onPaymentsChange([...payments, payment]);
    setNewPayment({ 
      ...newPayment, 
      amount: 0, 
      reference: '', 
      date: new Date().toISOString().split('T')[0],
      category: 'Paiement intermédiaire'
    });
  };

  if (role !== 'admin') return null;

  return (
    <Card className="p-4 lg:p-8 border-l-8 border-emerald-500">
      <div className="flex items-center gap-3 mb-6">
        <CreditCard className="w-6 h-6 text-emerald-500" />
        <h3 className="text-xl font-black text-slate-800 uppercase tracking-tight">Suivi des Paiements Clients</h3>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
        <div className="bg-emerald-50 p-6 rounded-2xl border border-emerald-100 flex flex-col justify-between h-[120px]">
          <span className="text-[10px] font-black text-emerald-600 uppercase tracking-wider">Total Reçu</span>
          <p className="text-3xl font-black text-emerald-700">{totalPaid.toLocaleString()} $</p>
        </div>
        <div className="bg-slate-50 p-6 rounded-2xl border border-slate-100 flex flex-col justify-between h-[120px]">
          <span className="text-[10px] font-black text-slate-400 uppercase tracking-wider">Valeur du Projet (TTC)</span>
          <p className="text-3xl font-black text-slate-800">{totalProjectValue.toLocaleString()} $</p>
        </div>
        <div className={`p-6 rounded-2xl border flex flex-col justify-between h-[120px] ${balance <= 0 ? 'bg-blue-50 border-blue-100' : 'bg-orange-50 border-orange-100'}`}>
          <span className={`text-[10px] font-black uppercase tracking-wider ${balance <= 0 ? 'text-blue-600' : 'text-orange-600'}`}>
            {balance <= 0 ? 'Projet Payé' : 'Solde à Recevoir'}
          </span>
          <p className={`text-3xl font-black ${balance <= 0 ? 'text-blue-700' : 'text-orange-700'}`}>
            {Math.abs(balance).toLocaleString()} $
          </p>
        </div>
      </div>

      <div className="bg-slate-50 p-6 rounded-[24px] border border-slate-200 mb-8">
        <h4 className="text-xs font-black text-slate-400 uppercase tracking-widest mb-4">Enregistrer un nouveau paiement</h4>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4 items-end">
          <div className="space-y-1.5">
            <label className="text-[10px] font-black text-slate-500 uppercase ml-1">Catégorie</label>
            <select 
              className="w-full h-12 px-4 rounded-xl border border-slate-200 bg-white text-sm font-bold outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all"
              value={newPayment.category || ''}
              onChange={(e) => handleCategoryChange(e.target.value as any)}
            >
              <option value="Dépôt initial (30%)">Dépôt initial (30%)</option>
              <option value="Paiement intermédiaire">Paiement intermédiaire</option>
              <option value="Paiement de solde">Paiement de solde</option>
            </select>
          </div>
          <div className="space-y-1.5">
            <label className="text-[10px] font-black text-slate-500 uppercase ml-1">Montant ($)</label>
            <Input 
              type="number" 
              value={newPayment.amount || ''} 
              onChange={(e) => setNewPayment({ ...newPayment, amount: Number(e.target.value) })}
              placeholder="0.00"
              className="bg-white"
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-[10px] font-black text-slate-500 uppercase ml-1">Méthode</label>
            <select 
              className="w-full h-12 px-4 rounded-xl border border-slate-200 bg-white text-sm font-bold outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all"
              value={newPayment.method}
              onChange={(e) => setNewPayment({ ...newPayment, method: e.target.value })}
            >
              <option value="Virement Interac">Virement Interac</option>
              <option value="Carte de crédit">Carte de crédit</option>
              <option value="Chèque">Chèque</option>
              <option value="Comptant">Comptant</option>
              <option value="Virement Bancaire">Virement Bancaire</option>
            </select>
          </div>
          <div className="space-y-1.5">
            <label className="text-[10px] font-black text-slate-500 uppercase ml-1">Date</label>
            <DatePicker 
              value={newPayment.date || ''} 
              onChange={(e) => setNewPayment({ ...newPayment, date: e.target.value })}
            />
          </div>
          <div className="space-y-1.5">
            <label className="text-[10px] font-black text-slate-500 uppercase ml-1">Référence / Note</label>
            <Input 
              value={newPayment.reference || ''} 
              onChange={(e) => setNewPayment({ ...newPayment, reference: e.target.value })}
              placeholder="Ex: #1234"
              className="bg-white"
            />
          </div>
        </div>
        <Button 
          onClick={addPayment} 
          className="mt-6 w-full md:w-auto bg-emerald-600 text-white px-8 h-12 rounded-xl font-black uppercase tracking-widest shadow-lg shadow-emerald-600/20 hover:scale-[1.02] active:scale-[0.98] transition-all flex items-center justify-center gap-2"
        >
          <Plus className="w-5 h-5" /> Ajouter le paiement
        </Button>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left">
          <thead>
            <tr className="border-b border-slate-100">
              <th className="pb-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Date</th>
              <th className="pb-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Catégorie</th>
              <th className="pb-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Méthode</th>
              <th className="pb-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Référence</th>
              <th className="pb-4 text-right text-[10px] font-black text-slate-400 uppercase tracking-widest">Montant</th>
              <th className="pb-4 text-right text-[10px] font-black text-slate-400 uppercase tracking-widest">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-50">
            {payments.length > 0 ? payments.map((p) => (
              <tr key={p.id} className="group">
                <td className="py-4 text-sm font-bold text-slate-600">{new Date(p.date).toLocaleDateString('fr-CA')}</td>
                <td className="py-4">
                  <span className="text-[10px] font-black uppercase px-2 py-1 bg-slate-100 rounded-lg text-slate-600 border border-slate-200">
                    {p.category || 'Paiement'}
                  </span>
                </td>
                <td className="py-4 text-sm font-bold text-slate-800">{p.method}</td>
                <td className="py-4 text-xs text-slate-400 italic">{p.reference || '—'}</td>
                <td className="py-4 text-right font-black text-slate-900">{p.amount.toLocaleString()} $</td>
                <td className="py-4 text-right">
                  <div className="flex justify-end gap-2">
                    {onGenerateReceipt && (
                      <button 
                        onClick={() => onGenerateReceipt(p.id)}
                        className="p-2 text-emerald-500 hover:bg-emerald-50 rounded-lg transition-all flex items-center gap-1 text-[10px] font-black uppercase"
                        title="Générer Reçu"
                      >
                        <FileText className="w-4 h-4" />
                        <span className="hidden md:inline">Reçu</span>
                      </button>
                    )}
                    <button 
                      onClick={() => removePayment(p.id)}
                      className="p-2 text-slate-300 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all"
                      title="Supprimer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </td>
              </tr>
            )) : (
              <tr>
                <td colSpan={6} className="py-8 text-center text-slate-400 italic text-sm">Aucun paiement enregistré pour le moment.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </Card>
  );
};

export default PaymentModule;
