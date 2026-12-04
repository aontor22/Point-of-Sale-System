import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import ProductInformationCard from "../ui/product/ProductsInformationCard";
import PricingStocksSection from "../ui/product/PricingStocksSection";
import ImagesSection from "../ui/product/ImagesSection";
import { Button } from "../ui/button";
import CustomFieldsSection from "../ui/product/CustomFieldSection";
import {
  createProduct,
  generateProductItemCode,
  generateProductSku,
  getCreateProductOptions,
} from "@/services/productService";
import { appToast } from "@/components/ui/AppToast";
import { hasPermission } from "@/utils/permissions";
import {
  mergeRuntimeSettings,
  toSettingBoolean,
} from "@/utils/runtimeSettings";


const appendFormValue = (formData, key, value) => {
  if (value === undefined || value === null) return;
  formData.append(key, value);
};

const buildProductPayload = (
  productInfo,
  pricing,
  customs,
  images,
  customFieldSettings
) => {
  const { customFieldValue, ...operationalCustoms } = customs;
  const customFieldLabel = String(
    customFieldSettings.productCustomField || ""
  ).trim();
  const payload = {
    ...productInfo,
    ...pricing,
    quantity: Number(pricing.quantity || 0),
    quantityAlert: Number(pricing.quantityAlert || 0),
    costPrice: Number(pricing.costPrice || 0),
    price: Number(pricing.price || 0),
    discountValue: pricing.discountValue || null,
    ...operationalCustoms,
    warrantyId: customs.warrantyId || null,
    customFields:
      customFieldSettings.enableCustomFields &&
      customFieldLabel &&
      String(customFieldValue || "").trim()
        ? JSON.stringify({
            [customFieldLabel]: String(customFieldValue).trim(),
          })
        : null,
    status: true,
  };

  const imageFile = images?.[0];

  if (!(imageFile instanceof File)) {
    return {
      ...payload,
      image: null,
    };
  }

  const formData = new FormData();

  Object.entries(payload).forEach(([key, value]) => {
    appendFormValue(formData, key, value);
  });

  formData.append("image", imageFile);

  return formData;
};

export default function AddProductView() {
  const navigate = useNavigate();

  const [productInfo, setProductInfo] = useState({
    storeId: "",
    warehouseId: "",
    name: "",
    slug: "",
    sku: "",
    sellingType: "",
    categoryId: "",
    subCategoryId: "",
    brandId: "",
    unitId: "",
    itemCode: "",
    barcodeSymbology: "",
    description: "",
  });

  const [pricing, setPricing] = useState({
    productType: "SIMPLE",
    quantity: "",
    costPrice: "",
    price: "",
    taxType: "",
    discountType: "",
    discountValue: "",
    quantityAlert: "",
  });

  const [images, setImages] = useState([]);

  const [customs, setCustoms] = useState({
    warrantyId: "",
    manufacturer: "",
    manufacturedDate: "",
    expiryDate: "",
    customFieldValue: "",
  });
  const [customFieldSettings, setCustomFieldSettings] = useState({
    enableCustomFields: false,
    productCustomField: "",
  });

  const [options, setOptions] = useState({
    stores: [],
    warehouses: [],
    categories: [],
    subCategories: [],
    brands: [],
    units: [],
    warranties: [],
  });

  const [loading, setLoading] = useState(false);
  const [optionsLoading, setOptionsLoading] = useState(false);

  useEffect(() => {
    const loadOptions = async () => {
      try {
        setOptionsLoading(true);
        const data = await getCreateProductOptions();
        setOptions(data);
        const customFields = mergeRuntimeSettings(
          data.customFieldSettings || {},
          {
            enableCustomFields: false,
            productCustomField: "",
          }
        );
        setCustomFieldSettings({
          enableCustomFields: toSettingBoolean(
            customFields.enableCustomFields,
            false
          ),
          productCustomField: String(customFields.productCustomField || "").trim(),
        });
      } catch (error) {
        console.error("Failed to load product options", error);
      } finally {
        setOptionsLoading(false);
      }
    };

    loadOptions();
  }, []);

  const handleGenerateSku = async () => {
    if (!hasPermission("products.create")) return;
    const sku = await generateProductSku();
    setProductInfo((prev) => ({ ...prev, sku }));
  };

  const handleGenerateItemCode = async () => {
    if (!hasPermission("products.create")) return;
    const itemCode = await generateProductItemCode();
    setProductInfo((prev) => ({ ...prev, itemCode }));
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    if (!hasPermission("products.create")) { appToast.error("Permission denied"); return; }

    const payload = buildProductPayload(
      productInfo,
      pricing,
      customs,
      images,
      customFieldSettings
    );

    try {
      setLoading(true);
      await createProduct(payload);
      appToast.success("Product added successfully");
      if (hasPermission("products.view")) navigate("/products");
      else {
        setProductInfo(previous => Object.fromEntries(Object.keys(previous).map(key => [key, ""])));
        setPricing(previous => ({ ...Object.fromEntries(Object.keys(previous).map(key => [key, ""])), productType: "SIMPLE" }));
        setImages([]);
        setCustoms(previous => Object.fromEntries(Object.keys(previous).map(key => [key, ""])));
      }
    } catch (error) {
      console.error("Product create failed", error);
      appToast.error(error.response?.data?.message || "Failed to add product.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={onSubmit} className="space-y-6">
      <ProductInformationCard
        values={productInfo}
        onChange={setProductInfo}
        options={options}
        optionsLoading={optionsLoading}
        onGenerateSku={handleGenerateSku}
        onGenerateItemCode={handleGenerateItemCode}
        onAddCategory={() => console.log("Open Add Category modal")}
      />

      <PricingStocksSection values={pricing} onChange={setPricing} />
      <ImagesSection files={images} setFiles={setImages} />

      <CustomFieldsSection
        values={customs}
        onChange={setCustoms}
        warranties={options.warranties}
        optionsLoading={optionsLoading}
        enableConfiguredField={customFieldSettings.enableCustomFields}
        configuredFieldLabel={customFieldSettings.productCustomField}
      />

      <div className="flex items-center justify-end gap-3">
        <Button
          type="button"
          variant="outline"
          onClick={() => navigate("/products")}
          disabled={loading}
        >
          Cancel
        </Button>

        <Button type="submit" disabled={loading || !hasPermission("products.create")}>
          {loading ? "Adding..." : "Add Product"}
        </Button>
      </div>
    </form>
  );
}
