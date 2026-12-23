<template>
  <div
    class="fixed inset-0 z-[999] flex items-end bg-black/40 backdrop-blur-sm"
    @click.self="closeModal"
  >
    <div
      class="sm:max-w-md sm:rounded-[32px] sm:p-6 max-h-[90dvh] w-full overflow-y-auto rounded-t-[32px] bg-white p-5 animate-slideUp"
    >
      <div class="mb-4 flex justify-center">
        <div class="h-1.5 w-16 rounded-full bg-gray-300"></div>
      </div>
      <h2 class="text-center text-xl font-bold sm:text-2xl">Thông tin</h2>

      <div class="mt-6 flex flex-col gap-2">
        <p class="mb-2 text-left text-xs font-bold tracking-wide text-gray-400">
          Tên sản phẩm
        </p>
        <div class="sm:text-base text-sm rounded-2xl bg-violet-50 p-4 text-color font-bold">
          {{ productName }}
        </div>
      </div>

      <div class="mt-6 flex flex-col gap-2">
        <p class="mb-2 text-left text-xs font-bold tracking-wide text-gray-400">
          Mã sản phẩm
        </p>
        <div class="sm:text-base break-all rounded-2xl text-sm bg-violet-50 p-4 text-color font-bold">
          {{ barcode }}
        </div>
      </div>

      <div class="mt-6 flex flex-col gap-2">
        <p class="mb-2 text-left text-xs font-bold tracking-wide text-gray-400">
          Dòng đời
        </p>
        <div class="sm:text-base rounded-2xl text-sm bg-violet-50 p-4 text-color font-bold">
          {{ lifecycle ? `${lifecycle} ngày` : "Chưa có" }}
        </div>
      </div>

      <div class="mt-6 flex flex-col gap-2">
        <p class="mb-2 text-left text-xs font-bold tracking-wide text-gray-400">
          Hạn sử dụng
        </p>
        <InputMask
          v-model="expiryDate"
          mask="99/99/9999"
          placeholder="ngày/tháng/năm"
          inputmode="numeric"
          class="expiry-input w-full !bg-white !text-black"
          :autoClear="false"
          @blur="touched = true"
          required
        />
        <p
          v-if="dateIssue"
          class="text-sm font-bold"
          :class="dateIssue.block ? 'text-red-500' : 'text-amber-600'"
        >
          {{ dateIssue.text }}
        </p>
        <p
          v-if="remainPercent !== null"
          class="text-sm font-bold"
          :class="needStockQty ? 'text-red-500' : 'text-green-600'"
        >
          HSD còn lại: {{ Math.floor(remainPercent) }}%
        </p>
      </div>

      <div v-if="needStockQty" class="mt-4 flex flex-col gap-2">
        <p class="text-left text-xs font-bold tracking-wide text-gray-400">
          Số lượng tồn cận date
        </p>
        <input
          v-model.trim="stockQty"
          inputmode="numeric"
          placeholder="Nhập số lượng"
          class="w-full rounded-2xl border border-gray-200 p-4 text-black"
        />
      </div>

      <p v-if="errorMessage" class="mt-2 text-center text-sm text-red-500">
        {{ errorMessage }}
      </p>

      <button
        class="flex items-center justify-center gap-2 mt-8 w-full rounded-2xl py-4 font-bold text-white button border-color transition active:scale-[0.98]"
        @click="handleSave"
        :disabled="isSaving"
      >
        {{ isSaving ? "Đang lưu..." : "Lưu" }}
        <i v-if="isSaving" class="pi pi-spin pi-spinner"></i>
      </button>

      <button
        @click="scanAgainBarcode"
        class="mt-4 w-full rounded-2xl border border-gray-200 py-4 font-bold text-color transition active:scale-[0.98]"
      >
        Scan tiếp
      </button>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch } from "vue";
import InputMask from "primevue/inputmask";
import { saveExpiryToSheet } from "../../services/appScriptService";
import { useToast } from "primevue/usetoast";
import { addOfflineExpiryQueue } from "../../services/offlineExpiryQueue";

const toast = useToast();
const props = defineProps({
  barcode: String,
  productName: String,
  lifecycle: { type: [Number, String], default: 0 },
});
const emit = defineEmits(["close", "save", "scan-again"]);

const expiryDate = ref("");
const stockQty = ref("");
const isSaving = ref(false);
const errorMessage = ref("");

function validateDate(value) {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value || "");
  if (!match) return "Nhập đủ ngày/tháng/năm, ví dụ 05/03/2027";

  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = Number(match[3]);

  if (month < 1 || month > 12) return "Tháng phải từ 01 đến 12";
  if (day < 1 || day > new Date(year, month, 0).getDate()) return "Ngày này không tồn tại trong tháng";

  return "";
}
function checkTyping(value) {
  const [day = "", month = "", year = ""] = value.replaceAll("_", "").split("/");

  if (day.length === 2 && (Number(day) < 1 || Number(day) > 31))
    return "Ngày phải từ 01 đến 31";

  if (month.length === 2) {
    if (Number(month) < 1 || Number(month) > 12) return "Tháng phải từ 01 đến 12";

    const y = year.length === 4 ? Number(year) : 2028;
    if (Number(day) > new Date(y, Number(month), 0).getDate())
      return "Ngày này không tồn tại trong tháng";
  }

  if (year.length >= 2 && !year.startsWith("20"))
    return "Năm phải bắt đầu bằng 20, ví dụ 2027";

  return "";
}
const remainPercent = computed(() => {
  const lifecycle = Number(props.lifecycle);
  if (validateDate(expiryDate.value) || !lifecycle) return null;

  const [day, month, year] = expiryDate.value.split("/").map(Number);
  const now = new Date();
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  const daysLeft = (Date.UTC(year, month - 1, day) - today) / 86400000;

  return (daysLeft / lifecycle) * 100;
});

const needStockQty = computed(
  () => remainPercent.value !== null && remainPercent.value < 30
);

const touched = ref(false);
const dateIssue = computed(() => {
  const value = expiryDate.value || "";
  if (!value) return null;

  const typingError = checkTyping(value);
  if (typingError) return { block: true, text: typingError };

  const invalid = validateDate(value);
  if (invalid) return touched.value ? { block: true, text: invalid } : null;

  const [day, month, year] = value.split("/").map(Number);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  if (new Date(year, month - 1, day) < today)
    return { block: false, text: "Hàng đã HẾT HẠN. Kiểm tra lại ngày trên bao bì!" };

  if (remainPercent.value > 100)
    return { block: true, text: "HSD dài hơn dòng đời sản phẩm. Có nhập nhầm năm không?" };

  return null;
});

watch(expiryDate, () => (errorMessage.value = ""));

const selectedBranch = computed(() => sessionStorage.getItem("selectedBranch"));

async function handleSave() {
  const error = validateDate(expiryDate.value);
  if (error) {
    errorMessage.value = error;
    return;
  }

  if (dateIssue.value?.block) {
    errorMessage.value = "Hạn sử dụng chưa đúng, vui lòng sửa lại";
    return;
  }

  if (needStockQty.value && !/^\d+$/.test(stockQty.value)) {
    errorMessage.value = "Vui lòng nhập số lượng tồn cận date";
    return;
  }

  if (!selectedBranch.value) {
    errorMessage.value = "The selected branch was not found.";
    return;
  }

  if (dateIssue.value && !confirm(`${dateIssue.value.text}\nVẫn lưu?`)) return;

  isSaving.value = true;
  errorMessage.value = "";
  const payload = {
    branchName: selectedBranch.value,
    barcode: props.barcode,
    productName: props.productName,
    expiryDate: expiryDate.value,
    stockQty: needStockQty.value ? stockQty.value : "",
  };

  try {
    if (!navigator.onLine) {
      addOfflineExpiryQueue(payload);
      toast.add({
        severity: "warn",
        summary: "Saved temporarily",
        detail:
          "Internet connection lost. Data will sync when the internet is restored.",
        life: 3000,
      });
      emit("save", payload);
      setTimeout(() => emit("close"), 500);
      return;
    }

    const result = await saveExpiryToSheet(payload);

    toast.add({
      severity: "success",
      summary: "Success!",
      detail:
        result.action === "updated"
          ? "Updated expiry date successfully."
          : "Added successfully",
      life: 2500,
      styleClass: "my-toast",
    });

    emit("save", result.data);
    setTimeout(() => emit("close"), 500);
    emit("scan-again");
  } catch (error) {
    console.error(error);
    addOfflineExpiryQueue(payload);
    toast.add({
      severity: "warn",
      summary: "Saved temporarily",
      detail: `Chưa lưu được: ${error.message}`,
      life: 3500,
    });
    emit("save", payload);
    setTimeout(() => emit("close"), 500);
  } finally {
    isSaving.value = false;
  }
}

function scanAgainBarcode() {
  emit("scan-again");
  emit("close");
}

function closeModal() {
  emit("close");
}
</script>
