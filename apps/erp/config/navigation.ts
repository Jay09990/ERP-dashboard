import {
  Route,
  ArrowRightLeft,
  BookOpen,
  Boxes,
  Briefcase,
  Building,
  Building2,
  CalendarDays,
  CalendarRange,
  ClipboardList,
  Clock,
  Coins,
  CreditCard,
  Database,
  FileCheck,
  FileCode,
  FileMinus,
  FilePlus,
  FileSpreadsheet,
  FolderTree,
  GitFork,
  Globe,
  Hash,
  HelpCircle,
  Landmark,
  LayoutDashboard,
  ListTree,
  type LucideIcon,
  Map,
  MapPin,
  Network,
  Package,
  Percent,
  Receipt,
  FileText,
  Ruler,
  Scale,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  Tag,
  Target,
  TrendingUp,
  Truck,
  UserCheck,
  Users,
  Users2,
  Wrench,
} from "lucide-react";

export interface NavChildItem {
  id: string;
  label: string;
  href: string;
  icon?: LucideIcon;
  badge?: string;
  permission?: string;
  exact?: boolean;
}

export interface NavSubGroup {
  id: string;
  title: string;
  items: NavChildItem[];
}

export interface NavParentItem {
  id: string;
  label: string;
  icon: LucideIcon;
  href?: string;
  permission?: string;
  children?: NavChildItem[];
  subGroups?: NavSubGroup[];
}

export const navigationConfig: NavParentItem[] = [
  {
    id: "dashboard",
    label: "Dashboard",
    icon: LayoutDashboard,
    href: "/",
  },
  {
    id: "sales",
    label: "Sales",
    icon: TrendingUp,
    children: [
      {
        id: "sales-overview",
        label: "Overview",
        href: "/sales",
        icon: LayoutDashboard,
        exact: true,
      },
      {
        id: "quotations",
        label: "Quotations",
        href: "/sales/quotations",
        icon: FileSpreadsheet,
      },
      {
        id: "sales-orders",
        label: "Sales Orders",
        href: "/sales/orders",
        icon: ShoppingCart,
      },
      {
        id: "delivery-challans",
        label: "Delivery Challans",
        href: "/sales/challans",
        icon: Truck,
      },
      {
        id: "proformas",
        label: "Proforma Invoices",
        href: "/sales/proformas",
        icon: FileText,
      },
      {
        id: "invoices",
        label: "Tax Invoices",
        href: "/sales/invoices",
        icon: Receipt,
      },
      {
        id: "credit-notes",
        label: "Credit Notes",
        href: "/sales/credit-notes",
        icon: FileMinus,
      },
    ],
  },
  {
    id: "purchase",
    label: "Purchase",
    icon: ShoppingBag,
    children: [
      {
        id: "purchase-overview",
        label: "Overview",
        href: "/purchase",
        icon: LayoutDashboard,
        exact: true,
      },
      {
        id: "purchase-orders",
        label: "Purchase Orders",
        href: "/purchase/orders",
        icon: ClipboardList,
      },
      {
        id: "purchase-invoices",
        label: "Purchase Invoices",
        href: "/purchase/invoices",
        icon: FileCheck,
      },
      {
        id: "debit-notes",
        label: "Debit Notes",
        href: "/purchase/debit-notes",
        icon: FilePlus,
      },
    ],
  },
  {
    id: "projects",
    label: "Projects",
    icon: Briefcase,
    children: [
      {
        id: "projects-overview",
        label: "Overview",
        href: "/projects/overview",
        icon: LayoutDashboard,
      },
      {
        id: "project-register",
        label: "Projects",
        href: "/projects",
        icon: Building2,
      },
      {
        id: "project-boq",
        label: "BOQ",
        href: "/projects/boq",
        icon: ListTree,
      },
      {
        id: "project-requisitions",
        label: "Requisitions",
        href: "/procurement/requisitions",
        icon: ClipboardList,
      },
      {
        id: "project-grn",
        label: "Goods Receipts",
        href: "/procurement/grn",
        icon: FileCheck,
      },
      {
        id: "project-site-issues",
        label: "Site Issues",
        href: "/procurement/site-issues",
        icon: Truck,
      },
      {
        id: "project-materials",
        label: "Material Journey",
        href: "/procurement/materials",
        icon: Route,
      },
      {
        id: "project-equipment",
        label: "Equipment",
        href: "/projects/equipment",
        icon: Wrench,
      },
    ],
  },
  {
    id: "crm",
    label: "CRM",
    icon: Target,
    children: [
      {
        id: "crm-overview",
        label: "Overview",
        href: "/crm",
        icon: LayoutDashboard,
        exact: true,
      },
      {
        id: "leads",
        label: "Leads",
        href: "/crm/leads",
        icon: Users,
      },
    ],
  },
  {
    id: "hrms",
    label: "HRMS",
    icon: Users,
    children: [
      {
        id: "hrms-dashboard",
        label: "Overview",
        href: "/hrms",
        icon: LayoutDashboard,
      },
      {
        id: "hrms-employees",
        label: "Employees",
        href: "/hrms/employees",
        icon: UserCheck,
      },
      {
        id: "hrms-attendance",
        label: "Attendance",
        href: "/hrms/attendance",
        icon: Clock,
      },
      {
        id: "hrms-leaves",
        label: "Leaves",
        href: "/hrms/leaves",
        icon: CalendarRange,
      },
      {
        id: "hrms-payroll",
        label: "Payroll",
        href: "/hrms/payroll",
        icon: Coins,
      },
      {
        id: "hrms-work-locations",
        label: "Work Locations",
        href: "/hrms/work-locations",
        icon: MapPin,
      },
      {
        id: "hrms-settings",
        label: "HR Settings",
        href: "/hrms/settings",
        icon: Briefcase,
      },
    ],
  },
  {
    id: "parties",
    label: "Parties",
    icon: Users2,
    children: [
      {
        id: "parties-overview",
        label: "Overview",
        href: "/parties",
        icon: LayoutDashboard,
        exact: true,
      },
      {
        id: "customers",
        label: "Customers",
        href: "/parties/customers",
        icon: UserCheck,
      },
      {
        id: "vendors",
        label: "Vendors",
        href: "/parties/vendors",
        icon: Building,
      },
    ],
  },
  {
    id: "inventory",
    label: "Inventory",
    icon: Package,
    children: [
      {
        id: "inventory-overview",
        label: "Overview",
        href: "/inventory",
        icon: LayoutDashboard,
        exact: true,
      },
      {
        id: "items",
        label: "Items",
        href: "/items",
        icon: Boxes,
      },
      {
        id: "item-categories",
        label: "Item Categories",
        href: "/items/categories",
        icon: FolderTree,
      },
      {
        id: "item-types",
        label: "Item Types",
        href: "/items/types",
        icon: Tag,
      },
      {
        id: "warehouses",
        label: "Warehouses",
        href: "/inventory/warehouses",
        icon: Building,
      },
      {
        id: "batches",
        label: "Item Batches",
        href: "/inventory/batches",
        icon: Tag,
      },
      {
        id: "stock-transfers",
        label: "Stock Transfers",
        href: "/inventory/transfers",
        icon: ArrowRightLeft,
      },
      {
        id: "stock-adjustments",
        label: "Stock Adjustments",
        href: "/inventory/adjustments",
        icon: Scale,
      },
      {
        id: "stock-summary",
        label: "Stock Summary",
        href: "/inventory/stock",
        icon: ClipboardList,
      },
      {
        id: "stock-ledger",
        label: "Stock Ledger",
        href: "/inventory/ledger",
        icon: BookOpen,
      },
    ],
  },
  {
    id: "administration",
    label: "Administration",
    icon: ShieldCheck,
    children: [
      {
        id: "administration-overview",
        label: "Overview",
        href: "/administration",
        icon: LayoutDashboard,
      },
      {
        id: "users",
        label: "Users",
        href: "/users",
        icon: Users,
        permission: "users:view",
      },
      {
        id: "roles",
        label: "Roles & Permissions",
        href: "/roles",
        icon: ShieldCheck,
        permission: "roles:view",
      },
      {
        id: "profile",
        label: "Company Profile",
        href: "/profile",
        icon: Building2,
        permission: "company:profile:update",
      },
    ],
  },
  {
    id: "masters",
    label: "Masters",
    icon: Database,
    href: "/masters",
    subGroups: [
      {
        id: "org-hr",
        title: "Organization & HR",
        items: [
          {
            id: "branches",
            label: "Branches",
            href: "/masters/branches",
            icon: GitFork,
          },
          {
            id: "departments",
            label: "Departments",
            href: "/masters/departments",
            icon: Network,
          },
          {
            id: "designations",
            label: "Designations",
            href: "/masters/designations",
            icon: Briefcase,
          },
          {
            id: "shifts",
            label: "Shifts",
            href: "/masters/shifts",
            icon: Clock,
          },
          {
            id: "holidays",
            label: "Holidays",
            href: "/masters/holidays",
            icon: CalendarDays,
          },
        ],
      },
      {
        id: "finance-banking",
        title: "Financial & Banking",
        items: [
          {
            id: "financial-years",
            label: "Financial Years",
            href: "/masters/financial-years",
            icon: CalendarRange,
          },
          {
            id: "currencies",
            label: "Currencies",
            href: "/masters/currencies",
            icon: Coins,
          },
          {
            id: "banks",
            label: "Bank Master",
            href: "/masters/banks",
            icon: Landmark,
          },
          {
            id: "payment-terms",
            label: "Payment Terms",
            href: "/masters/payment-terms",
            icon: CreditCard,
          },
          {
            id: "cost-centers",
            label: "Cost Centers",
            href: "/masters/cost-centers",
            icon: Target,
          },
          {
            id: "chart-of-accounts",
            label: "Chart of Accounts",
            href: "/masters/chart-of-accounts",
            icon: BookOpen,
          },
        ],
      },
      {
        id: "tax-measurement",
        title: "Tax & Measurement",
        items: [
          {
            id: "tax-types",
            label: "Tax Types",
            href: "/masters/taxes",
            icon: Percent,
          },
          {
            id: "uom",
            label: "Units of Measure (UOM)",
            href: "/masters/uom",
            icon: Ruler,
          },
          {
            id: "cr-dr-reasons",
            label: "Cr / Dr Reasons",
            href: "/masters/cr-dr-reasons",
            icon: HelpCircle,
          },
        ],
      },
      {
        id: "locations",
        title: "Locations",
        items: [
          {
            id: "countries",
            label: "Countries",
            href: "/masters/countries",
            icon: Globe,
          },
          {
            id: "states",
            label: "States",
            href: "/masters/states",
            icon: Map,
          },
          {
            id: "cities",
            label: "Cities",
            href: "/masters/cities",
            icon: MapPin,
          },
        ],
      },
      {
        id: "series-numbering",
        title: "Document Numbering",
        items: [
          {
            id: "document-types",
            label: "Document Types",
            href: "/masters/document-types",
            icon: FileCode,
          },
          {
            id: "document-series",
            label: "Document Series",
            href: "/masters/document-series",
            icon: Hash,
          },
        ],
      },
    ],
  },
];
