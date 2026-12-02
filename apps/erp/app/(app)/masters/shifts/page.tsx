"use client";

import { shiftApi } from "@/features/masters/api";
import { MasterListModal } from "@/features/masters/components/MasterListModal";

export default function ShiftsPage() {
  return (
    <MasterListModal
      title="Shifts"
      subtitle="Configure working shifts with start and end times for attendance and scheduling."
      eyebrow="Organization & HR"
      idField="shift_id"
      columns={[
        { key: "shift_name", label: "Shift Name" },
        { key: "start_time", label: "Start Time" },
        { key: "end_time", label: "End Time" },
      ]}
      fields={[
        {
          name: "shift_name",
          label: "Shift Name",
          required: true,
          placeholder: "e.g. General, Night",
        },
        // Backend columns are TIME, so send "09:00", never "9.00".
        { name: "start_time", label: "Start Time", type: "time", required: true },
        { name: "end_time", label: "End Time", type: "time", required: true },
      ]}
      useList={shiftApi.useList}
      useCreate={shiftApi.useCreate}
      useUpdate={shiftApi.useUpdate}
      useDelete={shiftApi.useDelete}
    />
  );
}
