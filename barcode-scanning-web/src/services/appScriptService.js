const PRODUCT_API_URL = "https://script.google.com/macros/s/AKfycbxuXgOZFwdB0oQT3Up1VBKvPrNwee4ncXQnYKf5aI4Ki926Ee5-ictS_7VBThfK4aeZ4Q/exec";


// const PRODUCT_API_URL='https://script.google.com/macros/s/AKfycbxij2sHfxPRs4vU1LsFyLTkpvh7E7tpReftpsfzZ9NN/dev'
export async function findProductById(barcode,branch) {
  const url = `${PRODUCT_API_URL}?action=findProduct&barcode=${barcode}&branch=${encodeURIComponent(branch)}`;

  const res = await fetch(url);
  const data = await res.json();

  if (!data.success) return null;

  return {
    name: data.name,
     lifecycle: Number(data.lifecycle) || 0,
  };
}

export async function getAllProducts(branch){
  const url =`${PRODUCT_API_URL}?action=getAllProducts&branch=${encodeURIComponent(branch)}`;

  const res = await fetch(url);
  const data = await res.json();

   if (!data.success) {
    throw new Error(data.message || "Can't get products");
  }

  return data;
}

export async function saveExpiryToSheet(payload){
  const response =  await fetch(PRODUCT_API_URL,{
    method:"POST",
    headers:{
      "Content-Type": "text/plain;charset=utf-8",
    },
    body:JSON.stringify(payload)
  })
  const data = await response.json();
  if(!data.success){
    throw new Error(data.message|| "Can't be saved")
  }
  console.log(response);
  return data;
}