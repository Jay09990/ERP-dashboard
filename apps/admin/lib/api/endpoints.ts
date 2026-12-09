export const endpoints = {
  admin: {
    register: "/api/admin/register",
    login: "/api/admin/login",
  },

  companies: "/api/admin/companies",
  company: (id: string | number) => `/api/admin/companies/${id}`,
  companyHardDelete: (id: string | number) =>
    `/api/admin/companies/${id}/harddelete`,
} as const;
