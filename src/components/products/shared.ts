// Select styles and option types shared by the products page and its parts.

import type { StylesConfig } from 'react-select';

// Custom styling for react-select components to match the flat border style
export const customSelectStyles: StylesConfig<any, false> = {
  control: (base, state) => ({
    ...base,
    backgroundColor: '#f8fafc', // slate-50
    borderColor: state.isFocused ? '#059669' : '#cbd5e1', // emerald-600 vs slate-300
    borderRadius: '0.5rem', // rounded-lg
    boxShadow: 'none',
    borderWidth: '1px',
    '&:hover': {
      borderColor: state.isFocused ? '#059669' : '#94a3b8',
    },
    minHeight: '38px',
    fontSize: '0.875rem',
  }),
  option: (base, state) => ({
    ...base,
    backgroundColor: state.isSelected
      ? '#059669'
      : state.isFocused
        ? '#ecfdf5'
        : 'white',
    color: state.isSelected ? 'white' : '#1e293b',
    fontSize: '0.875rem',
    cursor: 'pointer',
    '&:active': {
      backgroundColor: '#059669',
      color: 'white',
    }
  }),
  menu: (base) => ({
    ...base,
    borderRadius: '0.5rem',
    overflow: 'hidden',
    border: '1px solid #e2e8f0',
    boxShadow: 'none',
    zIndex: 9999,
  }),
  menuPortal: (base) => ({
    ...base,
    zIndex: 9999,
  }),
  singleValue: (base) => ({
    ...base,
    color: '#0f172a',
  }),
  placeholder: (base) => ({
    ...base,
    color: '#94a3b8',
  })
};

// Custom styling for G2G bulk modal react-select components to match the orange theme
export const g2gSelectStyles: StylesConfig<any, false> = {
  control: (base, state) => ({
    ...base,
    backgroundColor: 'white',
    borderColor: state.isFocused ? '#f97316' : '#cbd5e1', // orange-500 vs slate-300
    borderRadius: '0.5rem', // rounded-lg
    boxShadow: 'none',
    borderWidth: '1px',
    '&:hover': {
      borderColor: state.isFocused ? '#f97316' : '#94a3b8',
    },
    minHeight: '32px',
    fontSize: '0.75rem',
  }),
  valueContainer: (base) => ({
    ...base,
    padding: '0 8px',
  }),
  indicatorsContainer: (base) => ({
    ...base,
    height: '32px',
  }),
  option: (base, state) => ({
    ...base,
    backgroundColor: state.isSelected
      ? '#f97316' // orange-500
      : state.isFocused
        ? '#fff7ed' // orange-50
        : 'white',
    color: state.isSelected ? 'white' : '#1e293b',
    fontSize: '0.75rem',
    cursor: 'pointer',
    padding: '6px 12px',
    '&:active': {
      backgroundColor: '#f97316',
      color: 'white',
    }
  }),
  menu: (base) => ({
    ...base,
    borderRadius: '0.5rem',
    overflow: 'hidden',
    border: '1px solid #e2e8f0',
    boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1)',
    zIndex: 9999,
  }),
  menuPortal: (base) => ({
    ...base,
    zIndex: 9999,
  }),
  singleValue: (base) => ({
    ...base,
    color: '#1e293b',
  }),
  placeholder: (base) => ({
    ...base,
    color: '#94a3b8',
  })
};

export type SelectOption = {
  value: string;
  label: string;
  categoryId?: string;
  groupId?: string;
  deliveryMethodId?: string;
};

export type G2GAttributeGroupOption = {
  groupId: string;
  label: string;
  isRequired: boolean;
  options: SelectOption[];
  parentAttributeId?: string;
};

export type G2GAttributeNode = {
  attribute_id?: string;
  attribute_name?: string;
  sub_attribute_list?: G2GAttributeNode[];
  sub_attribute_group_list?: G2GAttributeGroupNode[];
};

export type G2GAttributeGroupNode = {
  attribute_group_id?: string;
  attribute_group_name?: string;
  is_required?: boolean;
  attribute_list?: G2GAttributeNode[];
};

export type U7SpuOption = SelectOption & {
  entityId: string;
  businessId: string;
};

export type U7AttributeGroupOption = {
  groupId: string;
  label: string;
  options: SelectOption[];
};

export type RemovedSourceLink = {
  id: number;
  title: string;
  url: string;
  reason: string;
  status?: number;
};
