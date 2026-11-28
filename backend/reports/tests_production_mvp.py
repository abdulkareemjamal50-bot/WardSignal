from django.test import TestCase
from rest_framework.test import APIClient
from core.models import User, StaffProfile, Notification
from reports.models import Category, Department, Report


class Fix9jaProductionMvpFlowTest(TestCase):
    """
    29-Step Production Persistence & Cross-User / Staff Verification Test Suite.
    Verifies real user identities, posts, comments, reactions, profile edits across
    logout/login, staff acknowledgements, status updates, public responses, and notifications.
    """

    def setUp(self):
        self.dept = Department.objects.create(
            name='Federal Ministry of Works & Roads',
        )
        self.cat = Category.objects.create(
            name='Roads & Potholes',
            description='Crater and road defects',
        )

    def test_29_step_cross_user_and_staff_persistence_flow(self):
        client_a = APIClient()
        client_b = APIClient()
        client_staff = APIClient()

        # Register Resident A with real name
        reg_a = client_a.post('/api/auth/register/', {
            'email': 'adewale.balogun@fix9ja.ng',
            'password': 'StrongPassword123!',
            'name': 'Adewale Balogun',
            'community': 'Ikeja, Lagos State',
            'phone': '+2348011112222',
        }, format='json')
        self.assertEqual(reg_a.status_code, 201)
        token_a = reg_a.data['token']
        user_a_id = reg_a.data['user']['id']
        self.assertEqual(reg_a.data['user']['name'], 'Adewale Balogun')
        self.assertEqual(reg_a.data['user']['displayName'], 'Adewale Balogun')
        self.assertEqual(reg_a.data['user']['firstName'], 'Adewale')
        self.assertEqual(reg_a.data['user']['lastName'], 'Balogun')
        client_a.credentials(HTTP_AUTHORIZATION=f'Bearer {token_a}')

        # Register Resident B with real name
        reg_b = client_b.post('/api/auth/register/', {
            'email': 'ngozi.eze@fix9ja.ng',
            'password': 'StrongPassword123!',
            'name': 'Ngozi Eze',
            'community': 'Surulere, Lagos State',
            'phone': '+2348033334444',
        }, format='json')
        self.assertEqual(reg_b.status_code, 201)
        token_b = reg_b.data['token']
        user_b_id = reg_b.data['user']['id']
        self.assertEqual(reg_b.data['user']['name'], 'Ngozi Eze')
        client_b.credentials(HTTP_AUTHORIZATION=f'Bearer {token_b}')

        # Create Staff User
        staff_user = User.objects.create(
            email='engr.musa@fix9ja.ng',
            name='Engr. Musa Danjuma',
            role='STAFF',
            community='Lagos Public Works'
        )
        staff_user.set_password('StaffPassword123!')
        staff_user.save()
        StaffProfile.objects.create(
            user=staff_user,
            department=self.dept,
            position='Senior Field Engineer',
            employee_code='FMW-001'
        )

        # =====================================================================
        # STEPS 1-3: USER A creates post -> USER B fetches feed -> sees USER A's real name
        # =====================================================================
        post_res = client_a.post('/api/reports/', {
            'title': 'Collapsed drainage culvert at Allen Avenue junction',
            'description': 'Heavy flooding blocking two lanes after rainfall.',
            'severity': 'HIGH',
            'categoryId': str(self.cat.id),
            'publicArea': 'Allen Avenue, Ikeja, Lagos',
            'latitude': 6.6018,
            'longitude': 3.3515,
            'images': ['data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='],
        }, format='json')
        self.assertEqual(post_res.status_code, 201)
        report_id = post_res.data['reportId']
        self.assertEqual(post_res.data['report']['reporterName'], 'Adewale Balogun')
        self.assertEqual(post_res.data['report']['reporterId'], user_a_id)

        # Step 2 & 3: USER B refreshes feed and sees USER A's post and exact real name
        feed_b = client_b.get('/api/reports/')
        self.assertEqual(feed_b.status_code, 200)
        items_b = feed_b.data['items']
        matching_posts = [p for p in items_b if p['id'] == report_id]
        self.assertEqual(len(matching_posts), 1)
        self.assertEqual(matching_posts[0]['reporterName'], 'Adewale Balogun')
        self.assertEqual(matching_posts[0]['title'], 'Collapsed drainage culvert at Allen Avenue junction')

        # =====================================================================
        # STEPS 4-6: USER B comments on USER A's post -> USER A refreshes -> sees USER B's real name & comment
        # =====================================================================
        comment_res = client_b.post(f'/api/reports/{report_id}/comments/', {
            'content': 'I passed Allen junction this morning, the culvert needs immediate barricade!',
        }, format='json')
        self.assertEqual(comment_res.status_code, 201)
        self.assertEqual(comment_res.data['comment']['userName'], 'Ngozi Eze')
        self.assertEqual(comment_res.data['comment']['userId'], user_b_id)
        self.assertEqual(comment_res.data['commentsCount'], 1)

        # Step 5 & 6: USER A refreshes report detail and sees USER B's real name and comment
        detail_a = client_a.get(f'/api/reports/{report_id}/')
        self.assertEqual(detail_a.status_code, 200)
        comments_on_a = detail_a.data['report']['comments']
        self.assertEqual(len(comments_on_a), 1)
        self.assertEqual(comments_on_a[0]['userName'], 'Ngozi Eze')
        self.assertEqual(comments_on_a[0]['content'], 'I passed Allen junction this morning, the culvert needs immediate barricade!')

        # Verify USER A received a real COMMENT notification from USER B
        notif_a = client_a.get('/api/users/notifications/')
        self.assertEqual(notif_a.status_code, 200)
        comment_notifs = [n for n in notif_a.data['notifications'] if n['type'] == 'COMMENT']
        self.assertEqual(len(comment_notifs), 1)

        # =====================================================================
        # STEPS 7-9: USER A & USER B react/like the post -> counts persist & sync
        # =====================================================================
        react_a = client_a.post(f'/api/reports/{report_id}/react/', {
            'reactionType': 'LOVE'
        }, format='json')
        self.assertEqual(react_a.status_code, 200)
        self.assertTrue(react_a.data['active'])
        self.assertEqual(react_a.data['reactionsCount'], 1)
        self.assertEqual(react_a.data['supportCount'], 1)

        # Step 8 & 9: USER B refreshes and sees the updated reaction count, then adds their own reaction
        detail_b = client_b.get(f'/api/reports/{report_id}/')
        self.assertEqual(detail_b.status_code, 200)
        self.assertEqual(detail_b.data['report']['reactionsCount'], 1)
        self.assertEqual(detail_b.data['report']['supportCount'], 1)

        react_b = client_b.post(f'/api/reports/{report_id}/react/', {
            'reactionType': 'FIRE'
        }, format='json')
        self.assertEqual(react_b.status_code, 200)
        self.assertEqual(react_b.data['reactionsCount'], 2)
        self.assertEqual(react_b.data['supportCount'], 2)

        # Verify USER A received a REACTION notification from USER B
        notif_a_after_rx = client_a.get('/api/users/notifications/')
        rx_notifs = [n for n in notif_a_after_rx.data['notifications'] if n['type'] == 'REACTION']
        self.assertEqual(len(rx_notifs), 1)

        # =====================================================================
        # STEPS 10-14: USER A updates profile name -> logs out -> logs in again ->
        #              updated name persists -> USER B sees USER A's updated name
        # =====================================================================
        # Also have USER A leave a comment first so we verify comment author name updates too
        client_a.post(f'/api/reports/{report_id}/comments/', {
            'content': 'Thank you Ngozi, I also uploaded a clear photo for the field engineers.'
        }, format='json')

        prof_update = client_a.put('/api/auth/profile/', {
            'name': 'Chief Adewale Balogun',
            'phone': '+2348099998888',
            'community': 'Allen Avenue, Ikeja',
            'bio': 'Chairman, Allen Residents Association'
        }, format='json')
        self.assertEqual(prof_update.status_code, 200)
        self.assertEqual(prof_update.data['user']['name'], 'Chief Adewale Balogun')
        self.assertEqual(prof_update.data['user']['displayName'], 'Chief Adewale Balogun')
        self.assertEqual(prof_update.data['user']['phone'], '+2348099998888')

        # Step 11 & 12: USER A logs out (clears token) and logs in again
        client_a.credentials()
        relogin_a = client_a.post('/api/auth/login/', {
            'email': 'adewale.balogun@fix9ja.ng',
            'password': 'StrongPassword123!'
        }, format='json')
        self.assertEqual(relogin_a.status_code, 200)
        self.assertEqual(relogin_a.data['user']['name'], 'Chief Adewale Balogun')
        new_token_a = relogin_a.data['token']
        client_a.credentials(HTTP_AUTHORIZATION=f'Bearer {new_token_a}')

        # Step 13: Verify GET /api/auth/me/ returns the persisted updated profile
        me_a = client_a.get('/api/auth/me/')
        self.assertEqual(me_a.status_code, 200)
        self.assertEqual(me_a.data['user']['name'], 'Chief Adewale Balogun')
        self.assertEqual(me_a.data['user']['phone'], '+2348099998888')

        # Step 14: USER B views the post & comments and sees USER A's updated name everywhere
        detail_b_after_name = client_b.get(f'/api/reports/{report_id}/')
        self.assertEqual(detail_b_after_name.status_code, 200)
        self.assertEqual(detail_b_after_name.data['report']['reporterName'], 'Chief Adewale Balogun')
        user_a_comments = [
            c for c in detail_b_after_name.data['report']['comments']
            if c['userId'] == user_a_id
        ]
        self.assertEqual(len(user_a_comments), 1)
        self.assertEqual(user_a_comments[0]['userName'], 'Chief Adewale Balogun')

        # =====================================================================
        # STEPS 15-23: STAFF logs in -> acknowledges report -> USER A sees acknowledgement ->
        #              STAFF updates status to IN_PROGRESS -> USER A sees status ->
        #              STAFF adds public response -> USER A sees public response & notifications
        # =====================================================================
        login_staff = client_staff.post('/api/auth/login/', {
            'email': 'engr.musa@fix9ja.ng',
            'password': 'StaffPassword123!'
        }, format='json')
        self.assertEqual(login_staff.status_code, 200)
        staff_token = login_staff.data['token']
        client_staff.credentials(HTTP_AUTHORIZATION=f'Bearer {staff_token}')

        # Step 17: STAFF acknowledges report
        ack_res = client_staff.patch(f'/api/reports/{report_id}/status/', {
            'status': 'ACKNOWLEDGED',
            'note': 'Report verified by Lagos Public Works dispatch desk.'
        }, format='json')
        self.assertEqual(ack_res.status_code, 200)
        self.assertEqual(ack_res.data['report']['status'], 'ACKNOWLEDGED')

        # Step 18 & 19: USER A refreshes and sees ACKNOWLEDGED status and history entry
        check_a_ack = client_a.get(f'/api/reports/{report_id}/')
        self.assertEqual(check_a_ack.status_code, 200)
        self.assertEqual(check_a_ack.data['report']['status'], 'ACKNOWLEDGED')
        self.assertTrue(
            any(h['status'] == 'ACKNOWLEDGED' and h['changedByName'] == 'Engr. Musa Danjuma'
                for h in check_a_ack.data['report']['history'])
        )

        # Step 20: STAFF changes status to IN_PROGRESS
        prog_res = client_staff.patch(f'/api/reports/{report_id}/status/', {
            'status': 'IN_PROGRESS',
            'note': 'Excavator and drainage repair crew deployed to Allen Avenue.'
        }, format='json')
        self.assertEqual(prog_res.status_code, 200)
        self.assertEqual(prog_res.data['report']['status'], 'IN_PROGRESS')

        # Step 21: USER A refreshes and sees IN_PROGRESS
        check_a_prog = client_a.get(f'/api/reports/{report_id}/')
        self.assertEqual(check_a_prog.data['report']['status'], 'IN_PROGRESS')

        # Step 22: STAFF adds public response
        pub_res = client_staff.post(f'/api/reports/{report_id}/response/', {
            'content': 'Precast concrete culvert slabs have arrived on site. Installation completes by 5 PM.'
        }, format='json')
        self.assertEqual(pub_res.status_code, 201)
        self.assertEqual(len(pub_res.data['publicResponses']), 1)
        self.assertEqual(pub_res.data['publicResponses'][0]['authorName'], 'Engr. Musa Danjuma')

        # Step 23: USER A refreshes and sees staff public response and notifications
        check_a_final = client_a.get(f'/api/reports/{report_id}/')
        self.assertEqual(check_a_final.status_code, 200)
        pub_list = check_a_final.data['report']['publicResponses']
        self.assertEqual(len(pub_list), 1)
        self.assertEqual(pub_list[0]['content'], 'Precast concrete culvert slabs have arrived on site. Installation completes by 5 PM.')
        self.assertEqual(pub_list[0]['authorName'], 'Engr. Musa Danjuma')

        # Verify USER A received STATUS_UPDATE and PUBLIC_RESPONSE notifications
        final_notifs_a = client_a.get('/api/users/notifications/').data['notifications']
        notif_types = {n['type'] for n in final_notifs_a}
        self.assertIn('STATUS_UPDATE', notif_types)
        self.assertIn('PUBLIC_RESPONSE', notif_types)
        self.assertIn('COMMENT', notif_types)
        self.assertIn('REACTION', notif_types)

        # Verify Health endpoint reports database diagnostics
        health_res = client_a.get('/api/health/')
        self.assertEqual(health_res.status_code, 200)
        self.assertEqual(health_res.data['status'], 'ok')
        self.assertIn('database', health_res.data)
        self.assertTrue(health_res.data['database']['connected'])
