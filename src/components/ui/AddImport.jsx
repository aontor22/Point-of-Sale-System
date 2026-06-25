import React from "react";
import { Button } from "./button";
import { Download, PlusCircle } from "lucide-react";
import { canUiAction } from "@/utils/permissions";

const AddImport = ({ onAddClick, onImportClick }) => {
    const canAdd = canUiAction("add");
    const canImport = canUiAction("import");

    if (!canAdd && !canImport) return null;

    return (
        <div className="flex items-center gap-2">
            {canAdd && (
                <Button
                    size="sm"
                    className="h-10 rounded-md bg-[#0b5ed7] px-4 font-semibold text-white hover:bg-[#0a58ca]"
                    onClick={onAddClick}
                >
                    <PlusCircle className="mr-2 h-4 w-4" />
                    Add Stock
                </Button>
            )}

            {canImport && (
                <Button
                    size="sm"
                    className="h-10 rounded-md bg-[#28a745] px-4 font-semibold text-white hover:bg-[#218838]"
                    onClick={onImportClick}
                >
                    <Download className="mr-2 h-4 w-4" />
                    Import Product
                </Button>
            )}
        </div>
    );
};

export default AddImport;
