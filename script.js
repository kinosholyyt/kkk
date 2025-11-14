$(document).ready(function() {

    // ==========================================================
    // 1. Theme Toggle (Переключение темы)
    // ==========================================================
    const themeToggle = $('#theme-toggle');
    const body = $('body');
    const currentTheme = localStorage.getItem('theme') || 'dark-theme';

    body.addClass(currentTheme);
    themeToggle.text(currentTheme === 'dark-theme' ? '☀️' : '🌙');

    themeToggle.on('click', function() {
        if (body.hasClass('dark-theme')) {
            body.removeClass('dark-theme').addClass('light-theme');
            localStorage.setItem('theme', 'light-theme');
            themeToggle.text('🌙');
        } else {
            body.removeClass('light-theme').addClass('dark-theme');
            localStorage.setItem('theme', 'dark-theme');
            themeToggle.text('☀️');
        }
    });

    // ==========================================================
    // 2. Bookings Management Logic (Логика бронирования - CRUD)
    // ==========================================================
    if ($('#bookingsTableBody').length > 0) {

        let bookings = [];
        let nextId = 1;

        // --- Инициализация данных и localStorage ---
        const storedBookings = localStorage.getItem('wanderlustBookings');
        if (storedBookings) {
            bookings = JSON.parse(storedBookings);
            if (bookings.length > 0) {
                // Находим максимальный ID и увеличиваем на 1
                nextId = Math.max(...bookings.map(b => b.id)) + 1;
            }
        } else {
            // Начальные данные, если localStorage пуст
            bookings = [
                { id: 1, destination: 'Romantic Paris', date: '2025-12-10', price: 1200, status: 'Confirmed' },
                { id: 2, destination: 'Tokyo Adventure', date: '2026-01-25', price: 2500, status: 'Pending' },
                { id: 3, destination: 'Iceland Lights', date: '2026-03-01', price: 1800, status: 'Confirmed' },
            ];
            nextId = 4;
        }

        function saveBookings() {
            localStorage.setItem('wanderlustBookings', JSON.stringify(bookings));
        }

        // --- Функция рендеринга таблицы ---
        function renderBookings(data) {
            const $tbody = $('#bookingsTableBody');
            $tbody.empty();
            const dataToRender = data || bookings;

            if (dataToRender.length === 0) {
                 $tbody.append('<tr><td colspan="6" class="text-center text-muted">Нет активных бронирований.</td></tr>');
                 return;
            }

            dataToRender.forEach(booking => {
                let statusClass = (booking.status === 'Confirmed') ? 'bg-success' :
                                  (booking.status === 'Pending') ? 'bg-warning text-dark' : 'bg-danger';

                const row = `
                    <tr>
                        <td>${booking.id}</td>
                        <td>${booking.destination}</td>
                        <td>${booking.date}</td>
                        <td>$${booking.price}</td>
                        <td><span class="badge ${statusClass}">${booking.status}</span></td>
                        <td>
                            <button class="btn btn-sm btn-info text-white edit-btn me-2" data-id="${booking.id}" data-bs-toggle="modal" data-bs-target="#bookingManagementModal">Edit</button>
                            <button class="btn btn-sm btn-danger delete-btn" data-id="${booking.id}">Delete</button>
                        </td>
                    </tr>
                `;
                $tbody.append(row);
            });

            attachEventListeners();
        }

        // --- Назначение слушателей событий (Edit и Delete) ---
        function attachEventListeners() {
            // EDIT Button Click (ЗАПОЛНЕНИЕ ФОРМЫ)
            $('.edit-btn').off('click').on('click', function() {
                const idToEdit = parseInt($(this).data('id'));
                const booking = bookings.find(b => b.id === idToEdit);

                if (booking) {
                    $('#bookingManagementModalLabel').text('Edit Booking ID: ' + booking.id);
                    // Заполнение полей
                    $('#bookingId').val(booking.id);
                    $('#destination').val(booking.destination);
                    $('#date').val(booking.date);
                    $('#price').val(booking.price);
                    $('#status').val(booking.status);

                    // Скрываем ошибки, если они были
                    $('#destination').removeClass('is-invalid-input');
                    $('#destinationError').hide();
                }
            });

            // DELETE Button Click
            $('.delete-btn').off('click').on('click', function() {
                const idToDelete = $(this).data('id');
                if (confirm(`Are you sure you want to delete Booking ID: ${idToDelete}?`)) {
                    bookings = bookings.filter(b => b.id != idToDelete);
                    saveBookings();
                    renderBookings();
                }
            });
        }

        // --- Кнопка "Add New Booking" (Очистка формы) ---
        $('#add-new-booking-btn').on('click', function() {
            $('#bookingManagementModalLabel').text('Add New Booking');
            $('#bookingId').val(''); // КРИТИЧНО: ОЧИЩАЕМ ID для режима добавления
            $('#bookingManagementForm')[0].reset();

            // Очищаем валидацию
            $('#destination').removeClass('is-invalid-input');
            $('#destinationError').hide();
        });

        // --- Обработка отправки формы (Add New или Edit) ---
        $('#bookingManagementForm').on('submit', function(e) {
            e.preventDefault();

            // Запускаем финальную проверку валидации
            if (!validateDestination()) {
                return; // Блокируем, если валидация не пройдена
            }

            const id = $('#bookingId').val();
            const formData = {
                destination: $('#destination').val(),
                date: $('#date').val(),
                price: parseFloat($('#price').val()),
                status: $('#status').val()
            };

            if (id) {
                // ЛОГИКА РЕДАКТИРОВАНИЯ
                const index = bookings.findIndex(b => b.id == id);
                if (index !== -1) {
                    bookings[index] = { id: parseInt(id), ...formData };
                }
            } else {
                // ЛОГИКА ДОБАВЛЕНИЯ НОВОГО
                const newBooking = { id: nextId++, ...formData };
                bookings.push(newBooking);
            }

            saveBookings();
            $('#bookingManagementModal').modal('hide');
            renderBookings();
        });

        // --- Поиск по направлению ---
        $('#searchDestination').on('input', function() {
            const query = $(this).val().toLowerCase();
            const filteredBookings = bookings.filter(booking =>
                booking.destination.toLowerCase().includes(query)
            );
            renderBookings(filteredBookings);
        });

        // --- Инициализация таблицы ---
        renderBookings();
    }

    // ==========================================================
    // 3. Валидация поля Destination в реальном времени (НОВАЯ ФУНКЦИЯ)
    // ==========================================================

    const $destinationInput = $('#destination');
    const $destinationError = $('#destinationError');

    function validateDestination() {
        const value = $destinationInput.val();

        // Регулярное выражение: проверяет, содержит ли строка хотя бы одну цифру (0-9)
        const containsNumber = /\d/.test(value);

        if (containsNumber) {
            $destinationInput.addClass('is-invalid-input');
            $destinationError.text('Название тура не должно содержать цифры.');
            $destinationError.show();
            return false;
        } else {
            $destinationInput.removeClass('is-invalid-input');
            $destinationError.hide();
            return true;
        }
    }

    // Запускаем валидацию при каждом событии ввода (в реальном времени)
    $destinationInput.on('input', validateDestination);

});