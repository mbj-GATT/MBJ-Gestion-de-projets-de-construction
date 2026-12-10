
import React, { useRef, useEffect, useState } from 'react';
import { Address } from '../types';
import { isDemoMode } from '../services/demoMode';

export const Button: React.FC<{
  onClick?: () => void;
  children: React.ReactNode;
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost';
  className?: string;
  type?: 'button' | 'submit';
  disabled?: boolean;
  title?: string;
}> = ({ onClick, children, variant = 'primary', className = '', type = 'button', disabled = false, title }) => {
  const base = "px-6 py-3 rounded-xl font-bold transition-all duration-200 active:scale-95 disabled:opacity-50 flex items-center justify-center gap-2 text-sm";
  const variants = {
    primary: "bg-[#FF6B35] text-white hover:bg-[#e85a20] shadow-md shadow-orange-500/20",
    secondary: "bg-white border border-slate-200 text-slate-700 hover:bg-slate-50",
    danger: "bg-red-50 text-red-600 border border-red-100 hover:bg-red-100",
    ghost: "bg-transparent text-slate-400 hover:text-slate-600"
  };
  
  return (
    <button type={type} onClick={onClick} className={`${base} ${variants[variant]} ${className}`} disabled={disabled} title={title}>
      {children}
    </button>
  );
};

export const Card: React.FC<React.HTMLAttributes<HTMLDivElement> & { children: React.ReactNode }> = ({ children, className = '', ...props }) => (
  <div 
    {...props}
    className={`bg-white rounded-[20px] border border-slate-100 shadow-[0_2px_20px_-5px_rgba(0,0,0,0.05)] ${className}`}
  >
    {children}
  </div>
);

export const Input: React.FC<React.InputHTMLAttributes<HTMLInputElement> & { label?: string }> = ({ label, className = '', ...props }) => (
  <div className="flex flex-col gap-2 w-full min-w-0">
    {label && <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider pl-1 whitespace-nowrap truncate">{label}</label>}
    <input 
      {...props} 
      className={`w-full min-w-0 px-3 md:px-4 py-3 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#FF6B35]/10 focus:border-[#FF6B35] transition-all text-sm placeholder:text-slate-300 ${className}`} 
    />
  </div>
);

export const DatePicker: React.FC<React.InputHTMLAttributes<HTMLInputElement> & { label?: string }> = ({ label, className = '', ...props }) => {
  const inputRef = useRef<HTMLInputElement>(null);

  const handleContainerClick = () => {
    const el = inputRef.current as any;
    if (!el) return;
    
    if ('showPicker' in el) {
        try {
            el.showPicker();
        } catch (e) {
            el.focus();
        }
    } else {
        el.focus();
    }
  };

  return (
    <div className="flex flex-col gap-2 w-full">
      {label && <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider pl-1">{label}</label>}
      <div className="relative group cursor-pointer" onClick={handleContainerClick}>
        <div className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 group-hover:text-[#FF6B35] transition-colors pointer-events-none">
           <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect width="18" height="18" x="3" y="4" rx="2" ry="2"/><line x1="16" x2="16" y1="2" y2="6"/><line x1="8" x2="8" y1="2" y2="6"/><line x1="3" x2="21" y1="10" y2="10"/></svg>
        </div>
        <input 
          ref={inputRef}
          type="date"
          {...props} 
          className={`w-full pl-12 pr-4 py-3 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#FF6B35]/10 focus:border-[#FF6B35] transition-all text-sm font-bold text-slate-700 placeholder:text-slate-300 cursor-pointer ${className} min-h-[46px]`}
        />
      </div>
    </div>
  );
};

export const Badge: React.FC<{ status: string }> = ({ status }) => {
  const isActive = status === 'Soumission envoyée';
  
  return (
    <span className={`px-4 py-2 rounded-full text-xs font-bold border whitespace-nowrap ${isActive ? 'bg-orange-50 text-[#FF6B35] border-orange-100' : 'bg-slate-50 text-slate-600 border-slate-200'}`}>
      {status}
    </span>
  );
};

export const LogoGatt: React.FC<{ size?: 'small' | 'normal' | 'large', className?: string; theme?: 'dark' | 'light' }> = ({ size = 'normal', className = '', theme = 'light' }) => {
  if (isDemoMode()) {
    const isDark = theme === 'dark';

    if (size === 'small') {
      return (
        <div className={`inline-flex items-center gap-2 select-none ${className}`} aria-label="MBJBS Business Systems">
          <img
            src="/demo-icon.png"
            alt="MBJBS"
            className="h-8 w-8 rounded-lg object-contain shrink-0"
          />
          <span className={`font-extrabold tracking-[0.06em] text-base leading-none ${isDark ? 'text-white' : 'text-[#00274D]'}`}>
            MBJ<span className="text-[#05B6D7]">BS</span>
          </span>
        </div>
      );
    }

    if (size === 'large') {
      return (
        <div className={`flex items-center justify-center select-none ${className}`} aria-label="MBJBS Business Systems">
          <img
            src={isDark ? '/demo-logo-dark.png' : '/demo-logo-light.png'}
            alt="MBJBS Business Systems — Smart Systems. Better Business."
            className={`h-24 w-auto max-w-[320px] object-contain ${isDark ? 'rounded-xl' : ''}`}
          />
        </div>
      );
    }

    return (
      <div className={`flex items-center justify-center select-none ${className}`} aria-label="MBJBS Business Systems">
        <img
          src={isDark ? '/demo-logo-dark.png' : '/demo-logo-compact.png'}
          alt="MBJBS Business Systems"
          className={`h-16 w-auto max-w-[210px] object-contain ${isDark ? 'rounded-lg' : ''}`}
        />
      </div>
    );
  }

  const sizes = {
    small: 'h-8',
    normal: 'h-20',
    large: 'h-24',
  };
  
  return (
    <div className={`flex items-center ${className}`}>
        <img 
            src="/logo.jpg" 
            alt="GATT Inc" 
            className={`${sizes[size]} w-auto max-w-full object-contain`} 
        />
    </div>
  );
};

// --- UTILITAIRES ADRESSE & TAXES ---

export const CANADIAN_PROVINCES = [
  { code: 'QC', name: 'Québec' },
  { code: 'ON', name: 'Ontario' },
  { code: 'NB', name: 'Nouveau-Brunswick' },
  { code: 'NS', name: 'Nouvelle-Écosse' },
  { code: 'MB', name: 'Manitoba' },
  { code: 'BC', name: 'Colombie-Britannique' },
  { code: 'PE', name: 'Île-du-Prince-Édouard' },
  { code: 'SK', name: 'Saskatchewan' },
  { code: 'AB', name: 'Alberta' },
  { code: 'NL', name: 'Terre-Neuve-et-Labrador' },
  { code: 'YT', name: 'Yukon' },
  { code: 'NT', name: 'Territoires du Nord-Ouest' },
  { code: 'NU', name: 'Nunavut' },
];

export interface ProvinceTaxRates {
    gst: number;
    pst: number;
    hst: number;
    pstName: string;
    isHST: boolean;
}

export const getTaxRates = (provinceCode: string): ProvinceTaxRates => {
    switch (provinceCode) {
        case 'QC': return { gst: 0.05, pst: 0.09975, hst: 0, pstName: 'TVQ', isHST: false };
        case 'ON': return { gst: 0, pst: 0, hst: 0.13, pstName: '', isHST: true };
        case 'BC': return { gst: 0.05, pst: 0.07, hst: 0, pstName: 'TVP', isHST: false };
        case 'MB': return { gst: 0.05, pst: 0.07, hst: 0, pstName: 'TVP', isHST: false };
        case 'SK': return { gst: 0.05, pst: 0.06, hst: 0, pstName: 'TVP', isHST: false };
        case 'NB': case 'NS': case 'PE': case 'NL': return { gst: 0, pst: 0, hst: 0.15, pstName: '', isHST: true };
        case 'AB': case 'YT': case 'NT': case 'NU': return { gst: 0.05, pst: 0, hst: 0, pstName: '', isHST: false };
        default: return { gst: 0.05, pst: 0.09975, hst: 0, pstName: 'TVQ', isHST: false }; // Défaut Québec
    }
};

export const formatAddress = (addr: Address | string | undefined): string => {
    const lines = formatAddressLines(addr);
    return lines.join(', ');
};

export const formatAddressLines = (addr: Address | string | undefined): string[] => {
    if (!addr) return [];
    if (typeof addr === 'string') return [addr]; // Fallback legacy
    
    const lines: string[] = [];
    if (addr.streetNumber || addr.streetName) {
        let streetPart = `${addr.streetNumber} ${addr.streetName}`.trim();
        if (addr.unit) streetPart += ` #${addr.unit}`;
        lines.push(streetPart);
    }
    
    const secondLineParts = [];
    if (addr.city) secondLineParts.push(addr.city);
    if (addr.province || addr.postalCode) {
        secondLineParts.push(`${addr.province} ${addr.postalCode}`.trim());
    }
    
    if (secondLineParts.length > 0) {
        lines.push(secondLineParts.join(', '));
    }
    
    return lines;
};

interface AddressInputFormProps {
    value: Address;
    onChange: (addr: Address) => void;
    label?: string;
    vertical?: boolean;
}

export const AddressInputForm: React.FC<AddressInputFormProps> = ({ value, onChange, label, vertical = false }) => {
    // Si value est undefined ou vide, initialiser
    const safeValue = value || { streetNumber: '', streetName: '', unit: '', city: '', province: 'QC', postalCode: '' };

    const update = (field: keyof Address, val: string) => {
        const next = { ...safeValue, [field]: val };
        // Formatage Code Postal
        if (field === 'postalCode') next.postalCode = val.toUpperCase();
        onChange(next);
    };

    return (
        <div className={`bg-slate-50 p-3.5 md:p-4 rounded-xl border border-slate-100 ${vertical ? 'space-y-4' : ''}`}>
            {label && (
                <div className="flex items-center gap-2 mb-2">
                    <span className="text-xs font-bold uppercase text-slate-500 tracking-wider">{label}</span>
                </div>
            )}
            
            <div className={`grid gap-3 md:gap-4 grid-cols-12 ${vertical ? 'md:grid-cols-6' : 'md:grid-cols-12'}`}>
                {/* Mobile: L1 N° + App/Unité, L2 Rue (100%), L3 Ville (100%), L4 Prov. + Code Postal | PC (md:): inchangé */}
                <div className={`min-w-0 col-span-5 order-1 md:order-none ${vertical ? 'md:col-span-1' : 'md:col-span-2'}`}>
                    <Input 
                        label="N°" 
                        placeholder="123" 
                        value={safeValue.streetNumber}
                        onChange={(e) => update('streetNumber', e.target.value)}
                    />
                </div>
                <div className={`min-w-0 col-span-12 order-3 md:order-none ${vertical ? 'md:col-span-3' : 'md:col-span-6'}`}>
                    <Input 
                        label="Rue" 
                        placeholder="Rue Principale" 
                        value={safeValue.streetName}
                        onChange={(e) => update('streetName', e.target.value)}
                    />
                </div>
                <div className={`min-w-0 col-span-7 order-2 md:order-none ${vertical ? 'md:col-span-2' : 'md:col-span-4'}`}>
                    <Input 
                        label="App / Unité" 
                        placeholder="Apt 4B" 
                        value={safeValue.unit}
                        onChange={(e) => update('unit', e.target.value)}
                    />
                </div>
                
                {/* Ville, Prov, Code Postal */}
                <div className={`min-w-0 col-span-12 order-4 md:order-none ${vertical ? 'md:col-span-3' : 'md:col-span-5'}`}>
                    <Input 
                        label="Ville" 
                        placeholder="Montréal" 
                        value={safeValue.city}
                        onChange={(e) => update('city', e.target.value)}
                    />
                </div>
                <div className={`min-w-0 col-span-5 order-5 md:order-none ${vertical ? 'md:col-span-1' : 'md:col-span-2'}`}>
                     <div className="flex flex-col gap-2 w-full min-w-0">
                        <label className="text-[10px] font-bold text-slate-500 uppercase tracking-wider pl-1 whitespace-nowrap">Prov.</label>
                        <select 
                            className="w-full min-w-0 px-3 md:px-2 py-3 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#FF6B35]/10 focus:border-[#FF6B35] transition-all text-sm font-medium min-h-[46px]"
                            value={safeValue.province}
                            onChange={(e) => update('province', e.target.value)}
                        >
                            {CANADIAN_PROVINCES.map(p => (
                                <option key={p.code} value={p.code}>{p.code}</option>
                            ))}
                        </select>
                    </div>
                </div>
                <div className={`min-w-0 col-span-7 order-6 md:order-none ${vertical ? 'md:col-span-2' : 'md:col-span-5'}`}>
                    <Input 
                        label="Code Postal" 
                        placeholder="H1A 1A1" 
                        value={safeValue.postalCode}
                        onChange={(e) => update('postalCode', e.target.value)}
                        maxLength={7}
                    />
                </div>
            </div>
        </div>
    );
};
