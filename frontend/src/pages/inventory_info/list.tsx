import React, { useEffect, useRef, useState } from "react";
import { Grid, html } from "gridjs";
import "gridjs/dist/theme/mermaid.css";
import Breadcrumb from "../../components/breadcrums";
import Header from "../../layouts/header";
import Sidemenu from "../../layouts/sidemenu";
import { Link } from "react-router-dom";
import axios from "axios";

interface InventoryItem {
  id: number;
  product_name: string;
  category: string;
  quantity: number;
  price: number;
  supplier: string;
  stock_status: string;
  description: string;
  image_path: string;
}

const InventoryList: React.FC = () => {
    const gridRef = useRef<HTMLDivElement>(null);
    const gridInstance = useRef<Grid | null>(null);
    const observerRef = useRef<MutationObserver | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string>("");
    const [selectedItem, setSelectedItem] = useState<InventoryItem | null>(null);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editForm, setEditForm] = useState({
        quantity: 0,
        price: 0
    });
    const [errors, setErrors] = useState({
        quantity: '',
        price: ''
    });
    const [notification, setNotification] = useState({
        show: false,
        message: '',
        type: 'success' // 'success' or 'error'
    });

    // Function to show notification
    const showNotification = (message: string, type: 'success' | 'error') => {
        setNotification({
            show: true,
            message,
            type
        });
        // Hide notification after 2 seconds
        setTimeout(() => {
            setNotification({
                show: false,
                message: '',
                type: 'success'
            });
        }, 2000);
    };

    const validateForm = () => {
        const newErrors = {
            quantity: '',
            price: ''
        };
        let isValid = true;

        // Quantity validation
        if (editForm.quantity < 0) {
            newErrors.quantity = 'Quantity cannot be negative';
            isValid = false;
        }

        // Price validation
        if (editForm.price <= 0) {
            newErrors.price = 'Price must be greater than 0';
            isValid = false;
        }

        setErrors(newErrors);
        return isValid;
    };

    const handleUpdate = async () => {
        if (!selectedItem) return;
        
        if (!validateForm()) {
            return;
        }

        try {
            const updateData = {
                ...selectedItem,
                quantity: editForm.quantity,
                price: editForm.price
            };

            const response = await axios.patch(
                `http://localhost:8000/api/inventory/${selectedItem.id}`,
                updateData,
                {
                    headers: {
                        'Content-Type': 'application/json',
                        'Accept': 'application/json'
                    }
                }
            );

            if (response.status === 200) {
                // Refresh the inventory list
                const inventoryResponse = await axios.get('http://localhost:8000/api/inventory');
                const inventoryData = inventoryResponse.data.map((item: InventoryItem) => [
                    item.id,
                    item.product_name,
                    item.category,
                    item.quantity,
                    item.price,
                    item.image_path ? `http://localhost:8000${item.image_path}` : null
                ]);

                if (gridInstance.current) {
                    gridInstance.current.updateConfig({
                        data: inventoryData.map((item: any[], index: number) => [item[0], ...item.slice(1)]),
                    }).forceRender();
                }

                setIsModalOpen(false);
                setErrors({ quantity: '', price: '' });
                showNotification('Inventory item updated successfully', 'success');
            }
        } catch (error: any) {
            console.error('Error updating inventory item:', error);
            if (error.response?.status === 422) {
                const serverErrors = error.response.data.errors || {};
                setErrors({
                    quantity: serverErrors.quantity?.[0] || '',
                    price: serverErrors.price?.[0] || ''
                });
                showNotification('Please check the form for errors', 'error');
            } else {
                showNotification('Failed to update inventory item', 'error');
            }
        }
    };

    const openEditModal = (item: InventoryItem) => {
        setSelectedItem(item);
        setEditForm({
            quantity: item.quantity,
            price: item.price
        });
        setErrors({ quantity: '', price: '' });
        setIsModalOpen(true);
    };

    const scrollToTop = () => {
        window.scrollTo({ top: 0, behavior: "smooth" });
    };

    useEffect(() => {
        const fetchInventory = async () => {
            try {
                const response = await axios.get('http://localhost:8000/api/inventory');
                const inventoryData = response.data.map((item: InventoryItem) => [
                    item.id,
                    item.product_name,
                    item.category,
                    item.quantity,
                    item.price,
                    item.image_path ? `http://localhost:8000${item.image_path}` : null
                ]);

                if (gridRef.current) {
                    gridRef.current.innerHTML = "";

                    gridInstance.current = new Grid({
                        columns: [
                            { name: "#", width: "10px" },
                            { name: "Part Name", width: "100px" },
                            { name: "Category", width: "100px" },
                            { 
                                name: "Quantity", 
                                width: "60px",
                                formatter: (cell: any) => {
                                    const quantity = Number(cell);
                                    return html(`
                                        <div style="color: ${quantity === 0 ? '#dc2626' : 'inherit'}; font-weight: ${quantity === 0 ? 'bold' : 'normal'}">
                                            ${quantity}
                                        </div>
                                    `);
                                }
                            },
                            { name: "Price", width: "70px" },
                            {
                                name: "Image",
                                width: "100px",
                                formatter: (cell) =>
                                    cell ? html(
                                        `<img src="${cell}" alt="Motor Part" style="width: 150px; height: 150px; object-fit: cover; border-radius: 5px;" />`
                                    ) : html('<div class="w-20 h-20 bg-gray-200"></div>'),
                            },
                            {
                                name: "Actions",
                                width: "50px",
                                formatter: (_, row) =>
                                    html(`
                                        <div class="flex justify-center gap-2">
                                            <button 
                                                class="bg-yellow-500 text-white px-2 py-1 rounded text-xs flex items-center"
                                                onclick="window.openEditModal(${row.cells[0].data})"
                                            >
                                                <i class="ri-pencil-line mr-1"></i>Edit
                                            </button>
                                        </div>
                                    `),
                            },
                        ],
                        pagination: { limit: 10 },
                        search: true,
                        sort: true,
                        data: inventoryData.map((item: any[], index: number) => [item[0], ...item.slice(1)]),
                    }).render(gridRef.current);

                    // Add global function for the grid to use
                    (window as any).openEditModal = (id: number) => {
                        const item = response.data.find((i: InventoryItem) => i.id === id);
                        if (item) {
                            openEditModal(item);
                        }
                    };

                    // Set up MutationObserver
                    const tableBody = gridRef.current.querySelector("tbody");
                    if (tableBody) {
                        observerRef.current = new MutationObserver(() => {
                            scrollToTop();
                        });
                        observerRef.current.observe(tableBody, { childList: true, subtree: true });
                    }
                }
                setLoading(false);
            } catch (err: any) {
                setError(err.response?.data?.message || "Failed to fetch inventory data");
                setLoading(false);
            }
        };

        fetchInventory();

        return () => {
            if (gridInstance.current) gridInstance.current.destroy();
            if (observerRef.current) observerRef.current.disconnect();
        };
    }, []);

    return (
        <>
            <Header onLogout={() => {}} />
            <Sidemenu onLogout={() => {}} />
            <div className="main-content app-content">
                {/* Success/Error Popup Modal */}
                {notification.show && (
                    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-[60]">
                        <div className={`bg-white rounded-lg p-6 shadow-xl transform transition-all duration-300 ${
                            notification.type === 'success' ? 'border-2 border-green-500' : 'border-2 border-red-500'
                        }`}>
                            <div className="flex items-center justify-center mb-4">
                                {notification.type === 'success' ? (
                                    <div className="w-12 h-12 bg-green-100 rounded-full flex items-center justify-center">
                                        <svg className="w-6 h-6 text-green-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7"></path>
                                        </svg>
                                    </div>
                                ) : (
                                    <div className="w-12 h-12 bg-red-100 rounded-full flex items-center justify-center">
                                        <svg className="w-6 h-6 text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12"></path>
                                        </svg>
                                    </div>
                                )}
                            </div>
                            <p className={`text-center text-lg font-medium ${
                                notification.type === 'success' ? 'text-green-600' : 'text-red-600'
                            }`}>
                                {notification.message}
                            </p>
                        </div>
                    </div>
                )}

                <div className="container-fluid">
                    <Breadcrumb
                        title="Inventory List"
                        links={[{ text: "Dashboard", link: "/dashboard" }]}
                        active="Inventory List"
                        buttons={
                            <Link
                                to="/inventory/create"
                                className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded flex items-center gap-2"
                            >
                                <i className="ri-add-line"></i> Add Inventory Item
                            </Link>
                        }
                    />
                    <div className="grid grid-cols-12 gap-x-6">
                        <div className="xxl:col-span-12 col-span-12">
                            <div className="box overflow-hidden main-content-card">
                                {loading ? (
                                    <div className="p-5 text-center">Loading...</div>
                                ) : error ? (
                                    <div className="p-5 text-center text-red-500">{error}</div>
                                ) : (
                                    <div ref={gridRef} className="box-body p-5" />
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* Edit Modal */}
            {isModalOpen && selectedItem && (
                <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
                    <div className="bg-white rounded-lg p-6 w-96">
                        <h2 className="text-xl font-bold mb-4">Edit Inventory Item</h2>
                        <div className="space-y-4">
                            <div>
                                <label className="block text-sm font-medium text-gray-700">Product Name</label>
                                <input
                                    type="text"
                                    value={selectedItem.product_name}
                                    disabled
                                    className="mt-1 block w-full rounded-md border-gray-300 shadow-sm bg-gray-100"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700">Quantity</label>
                                <input
                                    type="number"
                                    value={editForm.quantity}
                                    onChange={(e) => {
                                        setEditForm({ ...editForm, quantity: parseInt(e.target.value) });
                                        setErrors({ ...errors, quantity: '' });
                                    }}
                                    className={`mt-1 block w-full rounded-md border-gray-300 shadow-sm ${
                                        errors.quantity ? 'border-red-500' : ''
                                    }`}
                                />
                                {errors.quantity && (
                                    <p className="mt-1 text-sm text-red-600">{errors.quantity}</p>
                                )}
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700">Price</label>
                                <input
                                    type="number"
                                    value={editForm.price}
                                    onChange={(e) => {
                                        setEditForm({ ...editForm, price: parseFloat(e.target.value) });
                                        setErrors({ ...errors, price: '' });
                                    }}
                                    className={`mt-1 block w-full rounded-md border-gray-300 shadow-sm ${
                                        errors.price ? 'border-red-500' : ''
                                    }`}
                                />
                                {errors.price && (
                                    <p className="mt-1 text-sm text-red-600">{errors.price}</p>
                                )}
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700">Category</label>
                                <input
                                    type="text"
                                    value={selectedItem.category}
                                    disabled
                                    className="mt-1 block w-full rounded-md border-gray-300 shadow-sm bg-gray-100"
                                />
                            </div>
                        </div>
                        <div className="mt-6 flex justify-center gap-4">
                            <button
                                onClick={handleUpdate}
                                className="bg-blue-500 hover:bg-blue-600 text-white px-6 py-2 rounded text-sm font-medium w-24"
                            >
                                Save
                            </button>
                            <button
                                onClick={() => {
                                    setIsModalOpen(false);
                                    setErrors({ quantity: '', price: '' });
                                }}
                                className="bg-gray-500 hover:bg-gray-600 text-white px-6 py-2 rounded text-sm font-medium w-24"
                            >
                                Cancel
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </>
    );
};

export default InventoryList;
