import React from "react";
import StatExpenseCard from "../ui/CardChange";
import { FileText, Users, Calendar, UserCheck } from "lucide-react";

function EmployeeView({ summary = {} }) {
  return (
    <div className="flex-1 min-w-0">
      <div className="grid gap-4 [grid-template-columns:repeat(auto-fit,minmax(230px,1fr))]">
        <StatExpenseCard
          title="Total Employees"
          amount={String(summary.totalEmployees ?? 0)}
          period="All Staff Members"
          icon={<Users className="h-6 w-6" />}
          tone="blue"
        />

        <StatExpenseCard
          title="Present"
          amount={String(summary.present ?? summary.activeEmployees ?? 0)}
          period="Currently Working"
          icon={<UserCheck className="h-6 w-6" />}
          tone="green"
        />

        <StatExpenseCard
          title="Absent"
          amount={String(summary.absent ?? summary.inactiveEmployees ?? 0)}
          period="Not Checked In"
          icon={<FileText className="h-6 w-6" />}
          tone="red"
        />

        <StatExpenseCard
          title="On Leave"
          amount={String(summary.onLeave ?? summary.terminatedEmployees ?? 0)}
          period="Approved Leave"
          icon={<Calendar className="h-6 w-6" />}
          tone="violet"
        />
      </div>
    </div>
  );
}

export default EmployeeView;
