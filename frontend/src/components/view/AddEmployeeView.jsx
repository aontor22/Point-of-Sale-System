import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Save, X } from "lucide-react";

import EmployeePhotoCard from "@/components/ui/employee/EmployeePhotoCard";
import EmployeeBasicInfoCard from "@/components/ui/employee/EmployeeBasicInfoCard";
import EmployeeJobInfoCard from "@/components/ui/employee/EmployeeJobInfoCard";
import EmployeeAddressInfoCard from "@/components/ui/employee/EmployeeAddressInfoCard";
import EmployeeEmergencyContactCard from "@/components/ui/employee/EmployeeEmergencyContactCard";
import EmployeeAdditionalInfoCard from "@/components/ui/employee/EmployeeAdditionalInfoCard";

import ButtonComponent from "../ui/ChangeButton";
import ProductHeader from "@/components/ui/ProductHeader";
import Footer from "../ui/Footer";
import { Button } from "@/components/ui/button";
import { createEmployee, getEmployeeOptions } from "@/services/hrmService";
import { hasPermission } from "@/utils/permissions";
import { appToast } from "@/components/ui/AppToast";

const defaultForm = {
  photo: "",
  photoFile: null,
  status: "ACTIVE",
  fullName: "",
  employeeNo: "",
  email: "",
  phone: "",
  startDate: "",
  otherId: "",
  departmentId: "none",
  positionId: "none",
  shiftId: "none",
  monthlySalary: "",
  employmentType: "FULL_TIME",
  streetAddress: "",
  city: "",
  state: "",
  zipCode: "",
  country: "Bangladesh",
  emergencyContactName: "",
  emergencyRelationship: "",
  emergencyPhone: "",
  notes: "",
};

export default function AddEmployeeForm() {
  const navigate = useNavigate();
  const [isInventoryReportVisible] = useState(true);
  const [saving, setSaving] = useState(false);
  const [departments, setDepartments] = useState([]);
  const [positions, setPositions] = useState([]);
  const [shifts, setShifts] = useState([]);
  const [form, setForm] = useState(defaultForm);

  const update = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleCancel = () => {
    if (hasPermission("hrm.employees.view")) navigate("/hrm/employees");
    else setForm({ ...defaultForm });
  };

  const loadOptions = async () => {
    try {
      const data = await getEmployeeOptions();
      setDepartments(data.departments || []);
      setPositions(data.positions || []);
      setShifts((data.shifts || []).filter((shift) => shift.status === true && Number.isInteger(shift.lateGraceMinutes)));
    } catch (error) {
      console.error("Failed to load HRM options", error);
    }
  };

  useEffect(() => {
    loadOptions();
  }, []);

  const handleSubmit = async (event) => {
    event?.preventDefault?.();
    if (!hasPermission("hrm.employees.create")) return;

    if (!form.fullName.trim()) {
      appToast?.error?.("Full name is required");
      return;
    }

    if (!form.startDate) {
      appToast?.error?.("Start date is required");
      return;
    }

    try {
      setSaving(true);

      const payload = {
        photo: form.photo || null,
        photoFile: form.photoFile || null,
        status: form.status || "ACTIVE",
        fullName: form.fullName.trim(),
        employeeNo: form.employeeNo || undefined,
        email: form.email || null,
        phone: form.phone || null,
        startDate: form.startDate,
        departmentId: form.departmentId === "none" ? null : form.departmentId,
        positionId: form.positionId === "none" ? null : form.positionId,
        ...(form.shiftId !== "none" && { shiftId: form.shiftId }),
        monthlySalary: form.monthlySalary ? Number(form.monthlySalary) : null,
        employmentType: form.employmentType || "FULL_TIME",
        streetAddress: form.streetAddress || null,
        city: form.city || null,
        state: form.state || null,
        zipCode: form.zipCode || null,
        country: form.country || null,
        emergencyContactName: form.emergencyContactName || null,
        emergencyRelationship: form.emergencyRelationship || null,
        emergencyPhone: form.emergencyPhone || null,
        notes: form.notes || null,
      };

      await createEmployee(payload);
      appToast?.success?.("Employee created successfully");
      if (hasPermission("hrm.employees.view")) navigate("/hrm/employees");
      else setForm({ ...defaultForm });
    } catch (error) {
      console.error("Failed to create employee", error);
      appToast?.error?.(error?.response?.data?.message || "Failed to create employee");
    } finally {
      setSaving(false);
    }
  };

  return (
    <form className="app-ui-surface space-y-6" onSubmit={handleSubmit}>
      <div className="flex">
        <div className="min-w-0 flex-1">
          <ProductHeader title="Add New Employee" breadcrumbs={[{ label: "Dashboard" }, { label: "Employees" }, { label: "Add New Employee", active: true }]} />
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Create a new employee profile with all required information</p>
        </div>
        <div>
          <ButtonComponent
            title="Cancel"
            isVisible={isInventoryReportVisible}
            onClick={handleCancel}
            type="button"
            className="border bg-white gap-2 hover:bg-slate-50 dark:bg-slate-900 dark:hover:bg-slate-800"
            icon={<X size={20} />}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="md:col-span-1">
          <EmployeePhotoCard form={form} update={update} />
        </div>

        <div className="space-y-4 md:col-span-2">
          <EmployeeBasicInfoCard form={form} update={update} />
          <EmployeeJobInfoCard
            form={form}
            update={update}
            departments={departments}
            positions={positions}
            shifts={shifts}
          />
          <EmployeeAddressInfoCard form={form} update={update} />
          <EmployeeEmergencyContactCard form={form} update={update} />
          <EmployeeAdditionalInfoCard form={form} update={update} />
        </div>
      </div>

      <div className="w-full flex justify-end items-center gap-4 mt-4">
        <ButtonComponent
          title="Cancel"
          type="button"
          isVisible={isInventoryReportVisible}
          onClick={handleCancel}
          className="border bg-white gap-2 hover:bg-slate-50 dark:bg-slate-900 dark:hover:bg-slate-800"
          icon=""
        />

        <Button type="submit" disabled={saving} className="bg-blue-600 text-white gap-2 hover:bg-blue-700">
          <Save size={20} />
          {saving ? "Saving..." : "Save Employee"}
        </Button>
      </div>

      <Footer />
    </form>
  );
}
